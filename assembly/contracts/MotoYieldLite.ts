import { u256 } from '@btc-vision/as-bignum/assembly';
import {
    ABIDataTypes,
    Address,
    AddressMemoryMap,
    Blockchain,
    BytesWriter,
    Calldata,
    EMPTY_POINTER,
    NetEvent,
    OP_NET,
    Revert,
    SafeMath,
    StoredAddress,
    StoredBoolean,
    StoredU256,
    StoredU32,
} from '@btc-vision/btc-runtime/runtime';
import { IERC20, IMotoChef } from './interfaces';

class DepositEvent extends NetEvent {
    constructor(user: Address, amount: u256, totalDeposits: u256) {
        const writer = new BytesWriter(96);
        writer.writeAddress(user);
        writer.writeU256(amount);
        writer.writeU256(totalDeposits);
        super('Deposit', writer);
    }
}

class WithdrawEvent extends NetEvent {
    constructor(user: Address, amount: u256, rewardPaid: u256, totalDeposits: u256) {
        const writer = new BytesWriter(128);
        writer.writeAddress(user);
        writer.writeU256(amount);
        writer.writeU256(rewardPaid);
        writer.writeU256(totalDeposits);
        super('Withdraw', writer);
    }
}

class HarvestEvent extends NetEvent {
    constructor(caller: Address, harvested: u256, totalHarvested: u256) {
        const writer = new BytesWriter(96);
        writer.writeAddress(caller);
        writer.writeU256(harvested);
        writer.writeU256(totalHarvested);
        super('Harvest', writer);
    }
}

class EmergencyWithdrawEvent extends NetEvent {
    constructor(owner: Address, unstakedAmount: u256) {
        const writer = new BytesWriter(64);
        writer.writeAddress(owner);
        writer.writeU256(unstakedAmount);
        super('EmergencyWithdraw', writer);
    }
}

@final
export class MotoYieldLite extends OP_NET {
    private readonly balancesPointer: u16 = Blockchain.nextPointer;
    private readonly totalDepositsPointer: u16 = Blockchain.nextPointer;
    private readonly lpTokenPointer: u16 = Blockchain.nextPointer;
    private readonly motoChefPointer: u16 = Blockchain.nextPointer;
    private readonly poolIdPointer: u16 = Blockchain.nextPointer;
    private readonly totalHarvestedPointer: u16 = Blockchain.nextPointer;
    private readonly ownerPointer: u16 = Blockchain.nextPointer;
    private readonly pausedPointer: u16 = Blockchain.nextPointer;
    private readonly enteredPointer: u16 = Blockchain.nextPointer;

    private readonly balances: AddressMemoryMap;
    private readonly _totalDeposits: StoredU256 = new StoredU256(this.totalDepositsPointer, EMPTY_POINTER);
    private readonly _lpToken: StoredAddress = new StoredAddress(this.lpTokenPointer);
    private readonly _motoChef: StoredAddress = new StoredAddress(this.motoChefPointer);
    private readonly _poolId: StoredU32 = new StoredU32(this.poolIdPointer, 0);
    private readonly _totalHarvested: StoredU256 = new StoredU256(this.totalHarvestedPointer, EMPTY_POINTER);
    private readonly _owner: StoredAddress = new StoredAddress(this.ownerPointer);
    private readonly _paused: StoredBoolean = new StoredBoolean(this.pausedPointer, false);
    private readonly _entered: StoredBoolean = new StoredBoolean(this.enteredPointer, false);

    public constructor() {
        super();
        this.balances = new AddressMemoryMap(this.balancesPointer);
    }

    public override onDeployment(calldata: Calldata): void {
        const lpTokenAddress = calldata.readAddress();
        const motoChefAddress = calldata.readAddress();
        const poolId = calldata.readU32();

        if (lpTokenAddress.equals(Address.zero())) {
            throw new Revert('Invalid LP token');
        }

        if (motoChefAddress.equals(Address.zero())) {
            throw new Revert('Invalid MotoChef');
        }

        this._lpToken.value = lpTokenAddress;
        this._motoChef.value = motoChefAddress;
        this._poolId.value = poolId;
        this._owner.value = Blockchain.tx.origin;
    }

    @method({ name: 'amount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    @emit('Deposit')
    public deposit(calldata: Calldata): BytesWriter {
        this.requireNotPaused();
        this.enter();

        try {
            const amount = calldata.readU256();
            if (amount <= u256.Zero) {
                throw new Revert('Amount must be > 0');
            }

            const sender = Blockchain.tx.sender;
            IERC20.transferFrom(this._lpToken.value, sender, Blockchain.contractAddress, amount);

            // Reset then set approval to support strict ERC20 implementations.
            IERC20.approve(this._lpToken.value, this._motoChef.value, u256.Zero);
            IERC20.approve(this._lpToken.value, this._motoChef.value, amount);

            IMotoChef.deposit(this._motoChef.value, this._poolId.value, amount);

            const newBalance = SafeMath.add(this.balances.get(sender), amount);
            const newTotalDeposits = SafeMath.add(this._totalDeposits.value, amount);

            this.balances.set(sender, newBalance);
            this._totalDeposits.value = newTotalDeposits;

            this.emitEvent(new DepositEvent(sender, amount, newTotalDeposits));
            const writer = new BytesWriter(1);
            writer.writeBoolean(true);
            return writer;
        } finally {
            this.exit();
        }
    }

    @method({ name: 'amount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    @emit('Withdraw')
    public withdraw(calldata: Calldata): BytesWriter {
        this.requireNotPaused();
        this.enter();

        try {
            const amount = calldata.readU256();
            if (amount <= u256.Zero) {
                throw new Revert('Amount must be > 0');
            }

            const sender = Blockchain.tx.sender;
            const userBalance = this.balances.get(sender);
            if (userBalance < amount) {
                throw new Revert('Insufficient user balance');
            }

            const currentTotalDeposits = this._totalDeposits.value;
            if (currentTotalDeposits <= u256.Zero) {
                throw new Revert('No deposits');
            }

            // userShare = amount / totalDeposits (as requested by spec).
            const userShare = SafeMath.div(amount, currentTotalDeposits);
            let pendingReward = SafeMath.mul(this._totalHarvested.value, userShare);

            IMotoChef.withdraw(this._motoChef.value, this._poolId.value, amount);
            IERC20.transfer(this._lpToken.value, sender, amount);

            // Lite assumption: reward token is the same token tracked by totalHarvested accounting.
            const rewardAvailable = this._totalHarvested.value;
            if (pendingReward > rewardAvailable) {
                pendingReward = rewardAvailable;
            }

            if (pendingReward > u256.Zero) {
                IERC20.transfer(this._lpToken.value, sender, pendingReward);
                this._totalHarvested.value = SafeMath.sub(this._totalHarvested.value, pendingReward);
            }

            const newUserBalance = SafeMath.sub(userBalance, amount);
            const newTotalDeposits = SafeMath.sub(currentTotalDeposits, amount);
            this.balances.set(sender, newUserBalance);
            this._totalDeposits.value = newTotalDeposits;

            this.emitEvent(new WithdrawEvent(sender, amount, pendingReward, newTotalDeposits));

            const writer = new BytesWriter(1);
            writer.writeBoolean(true);
            return writer;
        } finally {
            this.exit();
        }
    }

    @method()
    @returns({ name: 'harvested', type: ABIDataTypes.UINT256 })
    @emit('Harvest')
    public harvest(_calldata: Calldata): BytesWriter {
        this.requireNotPaused();
        this.enter();

        try {
            const balanceBefore = IERC20.balanceOf(this._lpToken.value, Blockchain.contractAddress);
            let availableBefore = u256.Zero;
            if (balanceBefore > this._totalDeposits.value) {
                availableBefore = SafeMath.sub(balanceBefore, this._totalDeposits.value);
            }

            IMotoChef.claimRewards(this._motoChef.value, this._poolId.value);

            const balanceAfter = IERC20.balanceOf(this._lpToken.value, Blockchain.contractAddress);
            let availableAfter = u256.Zero;
            if (balanceAfter > this._totalDeposits.value) {
                availableAfter = SafeMath.sub(balanceAfter, this._totalDeposits.value);
            }

            let harvested = u256.Zero;
            if (availableAfter > availableBefore) {
                harvested = SafeMath.sub(availableAfter, availableBefore);
            }
            this._totalHarvested.value = SafeMath.add(this._totalHarvested.value, harvested);

            this.emitEvent(new HarvestEvent(Blockchain.tx.sender, harvested, this._totalHarvested.value));

            const writer = new BytesWriter(32);
            writer.writeU256(harvested);
            return writer;
        } finally {
            this.exit();
        }
    }

    @method()
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    @emit('EmergencyWithdraw')
    public emergencyWithdraw(_calldata: Calldata): BytesWriter {
        this.onlyOwner();
        this.enter();

        try {
            IMotoChef.emergencyWithdraw(this._motoChef.value, this._poolId.value);
            this._paused.value = true;

            const unstakedAmount = IERC20.balanceOf(this._lpToken.value, Blockchain.contractAddress);
            this.emitEvent(new EmergencyWithdrawEvent(Blockchain.tx.sender, unstakedAmount));

            const writer = new BytesWriter(1);
            writer.writeBoolean(true);
            return writer;
        } finally {
            this.exit();
        }
    }

    @method({ name: 'account', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'balance', type: ABIDataTypes.UINT256 })
    public balanceOf(calldata: Calldata): BytesWriter {
        const account = calldata.readAddress();
        const writer = new BytesWriter(32);
        writer.writeU256(this.balances.get(account));
        return writer;
    }

    @method()
    @returns({ name: 'totalDeposits', type: ABIDataTypes.UINT256 })
    public totalDeposits(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeU256(this._totalDeposits.value);
        return writer;
    }

    @method()
    @returns({ name: 'totalHarvested', type: ABIDataTypes.UINT256 })
    public totalHarvested(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeU256(this._totalHarvested.value);
        return writer;
    }

    @method()
    @returns({ name: 'lpToken', type: ABIDataTypes.ADDRESS })
    public lpToken(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeAddress(this._lpToken.value);
        return writer;
    }

    @method()
    @returns({ name: 'motoChef', type: ABIDataTypes.ADDRESS })
    public motoChef(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeAddress(this._motoChef.value);
        return writer;
    }

    @method()
    @returns({ name: 'poolId', type: ABIDataTypes.UINT32 })
    public poolId(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(4);
        writer.writeU32(this._poolId.value);
        return writer;
    }

    @method()
    @returns({ name: 'paused', type: ABIDataTypes.BOOL })
    public paused(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(1);
        writer.writeBoolean(this._paused.value);
        return writer;
    }

    private onlyOwner(): void {
        if (!Blockchain.tx.sender.equals(this._owner.value)) {
            throw new Revert('Not owner');
        }
    }

    private requireNotPaused(): void {
        if (this._paused.value) {
            throw new Revert('Contract paused');
        }
    }

    private enter(): void {
        if (this._entered.value) {
            throw new Revert('ReentrancyGuard: reentrant call');
        }
        this._entered.value = true;
    }

    private exit(): void {
        this._entered.value = false;
    }
}
