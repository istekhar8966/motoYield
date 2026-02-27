import { u256 } from '@btc-vision/as-bignum/assembly';
import { Address, Blockchain, BytesReader, BytesWriter } from '@btc-vision/btc-runtime/runtime';

// IERC20 selectors
const TRANSFER_SELECTOR: u32 = 0xa9059cbb; // transfer(address,uint256)
const TRANSFER_FROM_SELECTOR: u32 = 0x23b872dd; // transferFrom(address,address,uint256)
const APPROVE_SELECTOR: u32 = 0x095ea7b3; // approve(address,uint256)
const BALANCE_OF_SELECTOR: u32 = 0x70a08231; // balanceOf(address)

// IMotoChef selectors (uint256 poolId in calldata encoding)
const DEPOSIT_SELECTOR: u32 = 0xe2bbb158; // deposit(uint256,uint256)
const WITHDRAW_SELECTOR: u32 = 0x441a3e70; // withdraw(uint256,uint256)
const EMERGENCY_WITHDRAW_SELECTOR: u32 = 0x5312ea8e; // emergencyWithdraw(uint256)
const CLAIM_REWARDS_SELECTOR: u32 = 0x1a9ab75e; // claimRewards(uint256)

export class IERC20 {
    static transfer(token: Address, to: Address, amount: u256): void {
        const writer = new BytesWriter(68);
        writer.writeSelector(TRANSFER_SELECTOR);
        writer.writeAddress(to);
        writer.writeU256(amount);

        Blockchain.call(token, writer, true);
    }

    static transferFrom(token: Address, from: Address, to: Address, amount: u256): void {
        const writer = new BytesWriter(100);
        writer.writeSelector(TRANSFER_FROM_SELECTOR);
        writer.writeAddress(from);
        writer.writeAddress(to);
        writer.writeU256(amount);

        Blockchain.call(token, writer, true);
    }

    static approve(token: Address, spender: Address, amount: u256): void {
        const writer = new BytesWriter(68);
        writer.writeSelector(APPROVE_SELECTOR);
        writer.writeAddress(spender);
        writer.writeU256(amount);

        Blockchain.call(token, writer, true);
    }

    static balanceOf(token: Address, owner: Address): u256 {
        const writer = new BytesWriter(36);
        writer.writeSelector(BALANCE_OF_SELECTOR);
        writer.writeAddress(owner);

        const result = Blockchain.call(token, writer, true);
        const data: BytesReader = result.data;
        return data.readU256();
    }
}

export class IMotoChef {
    static deposit(chef: Address, poolId: u256, amount: u256): void {
        const writer = new BytesWriter(68);
        writer.writeSelector(DEPOSIT_SELECTOR);
        writer.writeU256(poolId);
        writer.writeU256(amount);

        Blockchain.call(chef, writer, true);
    }

    static withdraw(chef: Address, poolId: u256, amount: u256): void {
        const writer = new BytesWriter(68);
        writer.writeSelector(WITHDRAW_SELECTOR);
        writer.writeU256(poolId);
        writer.writeU256(amount);

        Blockchain.call(chef, writer, true);
    }

    static emergencyWithdraw(chef: Address, poolId: u256): void {
        const writer = new BytesWriter(36);
        writer.writeSelector(EMERGENCY_WITHDRAW_SELECTOR);
        writer.writeU256(poolId);

        Blockchain.call(chef, writer, true);
    }

    static claimRewards(chef: Address, poolId: u256): void {
        const writer = new BytesWriter(36);
        writer.writeSelector(CLAIM_REWARDS_SELECTOR);
        writer.writeU256(poolId);

        Blockchain.call(chef, writer, true);
    }
}
