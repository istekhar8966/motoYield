# MotoYield Lite (OP_NET)

Minimal single-contract LP yield vault for OP_NET testnet.

## What It Does

- Accepts LP token deposits
- Stakes LP into MotoChef
- Supports manual reward harvest
- Allows proportional withdrawals
- Tracks per-user balances + totals
- Emits events for deposit/withdraw/harvest/emergencyWithdraw

## Contract

- Name: `MotoYieldLite`
- File: `assembly/contracts/MotoYieldLite.ts`

## Constructor Parameters (onDeployment calldata order)

1. `lpTokenAddress: Address`
2. `motoChefAddress: Address`
3. `poolId: u32`

## Security Controls

- Input validation (`amount > 0`, balance checks, non-zero addresses)
- Reentrancy protection (`enter` / `exit` lock)
- Owner-gated emergency withdrawal
- Pause-on-emergency behavior
- Safe arithmetic through `SafeMath`

## Deploy (OP_NET testnet)

1. Compile contract to WASM/ABI with your OP_NET pipeline.
2. Encode deployment calldata in the constructor order above.
3. Deploy `MotoYieldLite` with:
   - `lpTokenAddress`: testnet LP token
   - `motoChefAddress`: testnet MotoChef
   - `poolId`: target pool id
4. Verify read methods:
   - `lpToken()`
   - `motoChef()`
   - `poolId()`
   - `paused()`

## Interaction Flow

1. User approves `MotoYieldLite` to spend LP tokens
2. User calls `deposit(amount)`
3. Any user can call `harvest()`
4. User calls `withdraw(amount)`
5. Owner can call `emergencyWithdraw()` if needed

## Events

- `Deposit(user, amount, totalDeposits)`
- `Withdraw(user, amount, rewardPaid, totalDeposits)`
- `Harvest(caller, harvested, totalHarvested)`
- `EmergencyWithdraw(owner, unstakedAmount)`

## Example Script

See `scripts/interact-motoyield-lite.ts`.

## Important Lite Assumption

This minimal version uses a single-token reward accounting path for simplicity. If MotoChef rewards are paid in a different token than LP, add a `rewardToken` storage field and transfer rewards from that token contract.
