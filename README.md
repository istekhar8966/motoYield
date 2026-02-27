# MotoYieldLite (OP_NET)

Minimal, production-oriented LP vault contract for OP_NET testnet with correct share-based reward accounting.

## Features

- LP deposits staked into MotoChef
- Share mint/burn model for fair ownership
- Manual harvest with reward checkpoint accounting
- Fair rewards across multi-user and staggered deposits
- Partial/full withdraw by shares
- Reentrancy protection and safe math
- Owner emergency withdraw with pause
- Events: `Deposit`, `Withdraw`, `Harvest`, `EmergencyWithdraw`

## Project Layout

- `assembly/contracts/MotoYieldLite.ts`: contract
- `assembly/contracts/interfaces.ts`: IERC20 + IMotoChef
- `assembly/index.ts`: OP_NET entrypoint
- `scripts/deploy-motoyield-lite.sh`: deployment wrapper
- `scripts/deploy-motoyield-lite.mjs`: deployment/signing script
- `scripts/test-motoyield-lite.mjs`: accounting tests
- `scripts/interact-motoyield-lite.ts`: interaction template

## Build

1. Install dependencies:
```bash
npm install
```

2. Compile contract:
```bash
npm run build
```

Output: `build/MotoYieldLite.wasm` and `build/MotoYieldLite.wat`

## Deploy

Use deployment script with constructor args in this order:

1. `lpToken: Address`
2. `rewardToken: Address`
3. `motoChef: Address`
4. `poolId: u32`

```bash
export OPNET_MNEMONIC="your twelve or twenty-four word mnemonic"
./scripts/deploy-motoyield-lite.sh <lpToken> <rewardToken> <motoChef> <poolId> [testnet]
```

The script:
- builds `build/MotoYieldLite.wasm`
- fetches UTXOs and challenge from OP_NET RPC
- signs deployment with your wallet keys
- broadcasts funding + deployment transactions

## Test

Run accounting tests:
```bash
npm test
```

Covers:
- deposit & share minting
- harvest reward accrual
- multi-user fairness
- partial withdraw
- emergency pause behavior

## Interact

Use the template:
```bash
node scripts/interact-motoyield-lite.ts
```

Update it with your generated OP_NET bindings/client calls.
