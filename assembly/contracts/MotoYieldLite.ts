import { u256 } from '@btc-vision/as-bignum/assembly';
import {
    Address,
    AddressMemoryMap,
    Blockchain,
    BytesWriter,
    Calldata,
    EMPTY_POINTER,
    NetEvent,
    ReentrancyGuard,
    ReentrancyLevel,
    Revert,
    SafeMath,
    StoredAddress,
    StoredBoolean,
    StoredU256,
} from '@btc-vision/btc-runtime/runtime';
import { IERC20, IMotoChef } from './interfaces';

const REWARD_PRECISION: u256 = u256.fromU64(1_000_000_000_000);

class DepositEvent extends NetEvent {
    constructor(user: Address, lpAmount: u256, mintedShares: u256, totalShares: u256) {
        const writer = new BytesWriter(128);
        writer.writeAddress(user);
        writer.writeU256(lpAmount);
        writer.writeU256(mintedShares);
        writer.writeU256(totalShares);
        super('Deposit', writer);
    }
}

class WithdrawEvent extends NetEvent {
    constructor(user: Address, burnedShares: u256, lpOut: u256, rewardOut: u256, totalShares: u256) {
        const writer = new BytesWriter(160);
        writer.writeAddress(user);
        writer.writeU256(burnedShares);
        writer.writeU256(lpOut);
        writer.writeU256(rewardOut);
        writer.writeU256(totalShares);
        super('Withdraw', writer);
    }
}

class HarvestEvent extends NetEvent {
    constructor(caller: Address, harvested: u256, totalHarvested: u256, accRewardPerShare: u256) {
        const writer = new BytesWriter(128);
        writer.writeAddress(caller);
        writer.writeU256(harvested);
        writer.writeU256(totalHarvested);
        writer.writeU256(accRewardPerShare);
        super('Harvest', writer);
    }
}

class EmergencyWithdrawEvent extends NetEvent {
    constructor(owner: Address, unstakedLpAmount: u256) {
        const writer = new BytesWriter(64);
        writer.writeAddress(owner);
        writer.writeU256(unstakedLpAmount);
        super('EmergencyWithdraw', writer);
    }
}

@final
export class MotoYieldLite extends ReentrancyGuard {
    protected readonly reentrancyLevel: ReentrancyLevel = ReentrancyLevel.STANDARD;

    private readonly userSharesPointer: u16 = Blockchain.nextPointer;
    private readonly userRewardDebtPointer: u16 = Blockchain.nextPointer;
    private readonly userPendingRewardsPointer: u16 = Blockchain.nextPointer;

    private readonly totalSharesPointer: u16 = Blockchain.nextPointer;
    private readonly totalDepositsPointer: u16 = Blockchain.nextPointer;
    private readonly totalHarvestedPointer: u16 = Blockchain.nextPointer;
    private readonly accRewardPerSharePointer: u16 = Blockchain.nextPointer;

    private readonly lpTokenPointer: u16 = Blockchain.nextPointer;
    private readonly rewardTokenPointer: u16 = Blockchain.nextPointer;
    private readonly motoChefPointer: u16 = Blockchain.nextPointer;
    private readonly poolIdPointer: u16 = Blockchain.nextPointer;

    private readonly ownerPointer: u16 = Blockchain.nextPointer;
    private readonly pausedPointer: u16 = Blockchain.nextPointer;

    private readonly userShares: AddressMemoryMap = new AddressMemoryMap(this.userSharesPointer);
    private readonly userRewardDebt: AddressMemoryMap = new AddressMemoryMap(this.userRewardDebtPointer);
    private readonly userPendingRewards: AddressMemoryMap = new AddressMemoryMap(this.userPendingRewardsPointer);

    private readonly _totalShares: StoredU256 = new StoredU256(this.totalSharesPointer, EMPTY_POINTER);
    private readonly _totalDeposits: StoredU256 = new StoredU256(this.totalDepositsPointer, EMPTY_POINTER);
    private readonly _totalHarvested: StoredU256 = new StoredU256(this.totalHarvestedPointer, EMPTY_POINTER);
    private readonly _accRewardPerShare: StoredU256 = new StoredU256(this.accRewardPerSharePointer, EMPTY_POINTER);

    private readonly _lpToken: StoredAddress = new StoredAddress(this.lpTokenPointer);
    private readonly _rewardToken: StoredAddress = new StoredAddress(this.rewardTokenPointer);
    private readonly _motoChef: StoredAddress = new StoredAddress(this.motoChefPointer);
    private readonly _poolId: StoredU256 = new StoredU256(this.poolIdPointer, EMPTY_POINTER);

    private readonly _owner: StoredAddress = new StoredAddress(this.ownerPointer);
    private readonly _paused: StoredBoolean = new StoredBoolean(this.pausedPointer, false);

    public constructor() {
        super();
    }

    public override onDeployment(calldata: Calldata): void {
        const lpTokenAddress = calldata.readAddress();
        const rewardTokenAddress = calldata.readAddress();
        const motoChefAddress = calldata.readAddress();
        const poolId = calldata.readU32();

        if (lpTokenAddress.equals(Address.zero())) {
            throw new Revert('Invalid LP token');
        }
        if (rewardTokenAddress.equals(Address.zero())) {
            throw new Revert('Invalid reward token');
        }
        if (motoChefAddress.equals(Address.zero())) {
            throw new Revert('Invalid MotoChef');
        }

        this._lpToken.value = lpTokenAddress;
        this._rewardToken.value = rewardTokenAddress;
        this._motoChef.value = motoChefAddress;
        this._poolId.value = u256.fromU64(poolId as u64);
        this._owner.value = Blockchain.tx.origin;
    }

    @method({ name: 'amount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'mintedShares', type: ABIDataTypes.UINT256 })
    @emit('Deposit')
    public deposit(calldata: Calldata): BytesWriter {
        this.requireNotPaused();

        const amount = calldata.readU256();
        if (amount <= u256.Zero) {
            throw new Revert('Amount must be > 0');
        }

        const sender = Blockchain.tx.sender;
        this.accrueUser(sender);

        const totalSharesBefore = this._totalShares.value;
        const totalDepositsBefore = this._totalDeposits.value;

        let mintedShares = amount;
        if (totalSharesBefore > u256.Zero && totalDepositsBefore > u256.Zero) {
            mintedShares = SafeMath.div(SafeMath.mul(amount, totalSharesBefore), totalDepositsBefore);
        }
        if (mintedShares <= u256.Zero) {
            throw new Revert('Zero shares minted');
        }

        IERC20.transferFrom(this._lpToken.value, sender, Blockchain.contractAddress, amount);
        IERC20.approve(this._lpToken.value, this._motoChef.value, u256.Zero);
        IERC20.approve(this._lpToken.value, this._motoChef.value, amount);
        IMotoChef.deposit(this._motoChef.value, this._poolId.value, amount);

        const newUserShares = SafeMath.add(this.userShares.get(sender), mintedShares);
        const newTotalShares = SafeMath.add(totalSharesBefore, mintedShares);
        const newTotalDeposits = SafeMath.add(totalDepositsBefore, amount);

        this.userShares.set(sender, newUserShares);
        this._totalShares.value = newTotalShares;
        this._totalDeposits.value = newTotalDeposits;
        this.userRewardDebt.set(sender, this.currentAccruedReward(newUserShares));

        this.emitEvent(new DepositEvent(sender, amount, mintedShares, newTotalShares));

        const writer = new BytesWriter(32);
        writer.writeU256(mintedShares);
        return writer;
    }

    @method({ name: 'shareAmount', type: ABIDataTypes.UINT256 })
    @returns({ name: 'lpOut', type: ABIDataTypes.UINT256 }, { name: 'rewardOut', type: ABIDataTypes.UINT256 })
    @emit('Withdraw')
    public withdraw(calldata: Calldata): BytesWriter {
        this.requireNotPaused();

        const shareAmount = calldata.readU256();
        if (shareAmount <= u256.Zero) {
            throw new Revert('Shares must be > 0');
        }

        const sender = Blockchain.tx.sender;
        const userSharesBefore = this.userShares.get(sender);
        if (userSharesBefore < shareAmount) {
            throw new Revert('Insufficient shares');
        }

        const totalSharesBefore = this._totalShares.value;
        const totalDepositsBefore = this._totalDeposits.value;
        if (totalSharesBefore <= u256.Zero || totalDepositsBefore <= u256.Zero) {
            throw new Revert('No liquidity');
        }

        this.accrueUser(sender);

        const lpOut = SafeMath.div(SafeMath.mul(shareAmount, totalDepositsBefore), totalSharesBefore);
        if (lpOut <= u256.Zero) {
            throw new Revert('Zero LP out');
        }

        const newUserShares = SafeMath.sub(userSharesBefore, shareAmount);
        const newTotalShares = SafeMath.sub(totalSharesBefore, shareAmount);
        const newTotalDeposits = SafeMath.sub(totalDepositsBefore, lpOut);

        this.userShares.set(sender, newUserShares);
        this._totalShares.value = newTotalShares;
        this._totalDeposits.value = newTotalDeposits;

        IMotoChef.withdraw(this._motoChef.value, this._poolId.value, lpOut);
        IERC20.transfer(this._lpToken.value, sender, lpOut);

        const rewardOut = this.userPendingRewards.get(sender);
        if (rewardOut > u256.Zero) {
            this.userPendingRewards.set(sender, u256.Zero);
            IERC20.transfer(this._rewardToken.value, sender, rewardOut);
        }

        this.userRewardDebt.set(sender, this.currentAccruedReward(newUserShares));

        this.emitEvent(new WithdrawEvent(sender, shareAmount, lpOut, rewardOut, newTotalShares));

        const writer = new BytesWriter(64);
        writer.writeU256(lpOut);
        writer.writeU256(rewardOut);
        return writer;
    }

    @method()
    @returns({ name: 'harvested', type: ABIDataTypes.UINT256 })
    @emit('Harvest')
    public harvest(_calldata: Calldata): BytesWriter {
        this.requireNotPaused();

        if (this._totalShares.value <= u256.Zero) {
            throw new Revert('No shares');
        }

        const rewardToken = this._rewardToken.value;
        const beforeBalance = IERC20.balanceOf(rewardToken, Blockchain.contractAddress);

        IMotoChef.claimRewards(this._motoChef.value, this._poolId.value);

        const afterBalance = IERC20.balanceOf(rewardToken, Blockchain.contractAddress);
        if (afterBalance < beforeBalance) {
            throw new Revert('Invalid harvest delta');
        }

        const harvested = SafeMath.sub(afterBalance, beforeBalance);
        if (harvested > u256.Zero) {
            const rewardIncrement = SafeMath.div(SafeMath.mul(harvested, REWARD_PRECISION), this._totalShares.value);
            this._accRewardPerShare.value = SafeMath.add(this._accRewardPerShare.value, rewardIncrement);
            this._totalHarvested.value = SafeMath.add(this._totalHarvested.value, harvested);
        }

        this.emitEvent(
            new HarvestEvent(
                Blockchain.tx.sender,
                harvested,
                this._totalHarvested.value,
                this._accRewardPerShare.value,
            ),
        );

        const writer = new BytesWriter(32);
        writer.writeU256(harvested);
        return writer;
    }

    @method()
    @returns({ name: 'unstakedLp', type: ABIDataTypes.UINT256 })
    @emit('EmergencyWithdraw')
    public emergencyWithdraw(_calldata: Calldata): BytesWriter {
        this.onlyOwner();

        IMotoChef.emergencyWithdraw(this._motoChef.value, this._poolId.value);
        this._paused.value = true;

        const unstaked = IERC20.balanceOf(this._lpToken.value, Blockchain.contractAddress);
        this.emitEvent(new EmergencyWithdrawEvent(Blockchain.tx.sender, unstaked));

        const writer = new BytesWriter(32);
        writer.writeU256(unstaked);
        return writer;
    }

    @method({ name: 'account', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'pendingReward', type: ABIDataTypes.UINT256 })
    public pendingReward(calldata: Calldata): BytesWriter {
        const account = calldata.readAddress();

        const shares = this.userShares.get(account);
        const rewardDebt = this.userRewardDebt.get(account);
        let pending = this.userPendingRewards.get(account);

        const accrued = this.currentAccruedReward(shares);
        if (accrued > rewardDebt) {
            pending = SafeMath.add(pending, SafeMath.sub(accrued, rewardDebt));
        }

        const writer = new BytesWriter(32);
        writer.writeU256(pending);
        return writer;
    }

    @method({ name: 'account', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'shares', type: ABIDataTypes.UINT256 })
    public sharesOf(calldata: Calldata): BytesWriter {
        const account = calldata.readAddress();
        const writer = new BytesWriter(32);
        writer.writeU256(this.userShares.get(account));
        return writer;
    }

    @method()
    @returns({ name: 'totalShares', type: ABIDataTypes.UINT256 })
    public totalShares(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeU256(this._totalShares.value);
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
    @returns({ name: 'accRewardPerShare', type: ABIDataTypes.UINT256 })
    public accRewardPerShare(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeU256(this._accRewardPerShare.value);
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
    @returns({ name: 'rewardToken', type: ABIDataTypes.ADDRESS })
    public rewardToken(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeAddress(this._rewardToken.value);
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
    @returns({ name: 'poolId', type: ABIDataTypes.UINT256 })
    public poolId(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(32);
        writer.writeU256(this._poolId.value);
        return writer;
    }

    @method()
    @returns({ name: 'paused', type: ABIDataTypes.BOOL })
    public paused(_calldata: Calldata): BytesWriter {
        const writer = new BytesWriter(1);
        writer.writeBoolean(this._paused.value);
        return writer;
    }

    @method({ name: 'newRewardToken', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'success', type: ABIDataTypes.BOOL })
    public setRewardToken(calldata: Calldata): BytesWriter {
        this.onlyOwner();
        const token = calldata.readAddress();
        if (token.equals(Address.zero())) {
            throw new Revert('Invalid reward token');
        }

        this._rewardToken.value = token;

        const writer = new BytesWriter(1);
        writer.writeBoolean(true);
        return writer;
    }

    private accrueUser(account: Address): void {
        const shares = this.userShares.get(account);
        const debt = this.userRewardDebt.get(account);

        const accrued = this.currentAccruedReward(shares);
        if (accrued > debt) {
            const delta = SafeMath.sub(accrued, debt);
            const pending = this.userPendingRewards.get(account);
            this.userPendingRewards.set(account, SafeMath.add(pending, delta));
        }

        this.userRewardDebt.set(account, accrued);
    }

    private currentAccruedReward(shares: u256): u256 {
        if (shares <= u256.Zero) {
            return u256.Zero;
        }
        return SafeMath.div(SafeMath.mul(shares, this._accRewardPerShare.value), REWARD_PRECISION);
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
}
