#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 4 ]; then
  echo "Usage: $0 <lpToken> <rewardToken> <motoChef> <poolId> [network]"
  echo "Example: $0 0x... 0x... 0x... 1 testnet"
  exit 1
fi

LP_TOKEN="$1"
REWARD_TOKEN="$2"
MOTO_CHEF="$3"
POOL_ID="$4"
NETWORK="${5:-testnet}"

npm run build

node ./scripts/deploy-motoyield-lite.mjs \
  --lpToken "$LP_TOKEN" \
  --rewardToken "$REWARD_TOKEN" \
  --motoChef "$MOTO_CHEF" \
  --poolId "$POOL_ID" \
  --network "$NETWORK" \
  --wasm ./build/MotoYieldLite.wasm
