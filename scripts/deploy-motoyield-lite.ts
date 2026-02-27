import fs from 'node:fs';
import process from 'node:process';
import { networks, type Network } from '@btc-vision/bitcoin';
import {
  BinaryWriter,
  ChallengeSolution,
  Mnemonic,
  OPNetLimitedProvider,
  TransactionFactory,
  type RawChallenge,
  type UTXO,
} from '@btc-vision/transaction';
import { JSONRpcProvider } from 'opnet';

function pickNetwork(name: string): { network: Network; rpc: string } {
  if (name === 'mainnet') {
    return { network: networks.mainnet, rpc: 'https://mainnet.opnet.org' };
  }
  if (name === 'testnet') {
    return { network: networks.testnet, rpc: 'https://testnet.opnet.org' };
  }
  return { network: networks.regtest, rpc: 'https://regtest.opnet.org' };
}

function argValue(flag: string): string {
  const i = process.argv.indexOf(flag);
  if (i === -1 || !process.argv[i + 1]) {
    throw new Error(`Missing ${flag}`);
  }
  return process.argv[i + 1];
}

async function main(): Promise<void> {
  const lpToken = argValue('--lpToken');
  const rewardToken = argValue('--rewardToken');
  const motoChef = argValue('--motoChef');
  const poolId = Number(argValue('--poolId'));

  if (!Number.isInteger(poolId) || poolId < 0) {
    throw new Error('poolId must be a non-negative integer');
  }

  const wasmPath = process.argv.includes('--wasm') ? argValue('--wasm') : './build/MotoYieldLite.wasm';
  const networkName = process.argv.includes('--network') ? argValue('--network') : 'testnet';

  const mnemonicWords = process.env.OPNET_MNEMONIC;
  if (!mnemonicWords) {
    throw new Error('Missing OPNET_MNEMONIC in environment');
  }

  const { network, rpc } = pickNetwork(networkName);

  const bytecode = fs.readFileSync(wasmPath);
  const mnemonic = new Mnemonic(mnemonicWords, '', network);
  const wallet = mnemonic.derive(0);

  const provider = new OPNetLimitedProvider(rpc);
  const rpcProvider = new JSONRpcProvider({ url: rpc, network });

  const utxos: UTXO[] = await provider.fetchUTXO({
    address: wallet.p2tr,
    minAmount: 1000n,
    requestedAmount: 500_000n,
  });

  if (!utxos.length) {
    throw new Error(`No deployable UTXOs found for ${wallet.p2tr}`);
  }

  const challengeRaw = (await rpcProvider.getChallenge()).toRaw() as RawChallenge;
  const challenge = new ChallengeSolution(challengeRaw);

  const calldataWriter = new BinaryWriter();
  calldataWriter.writeAddress(lpToken);
  calldataWriter.writeAddress(rewardToken);
  calldataWriter.writeAddress(motoChef);
  calldataWriter.writeU32(poolId);
  const calldata = calldataWriter.getBuffer();

  const txFactory = new TransactionFactory();
  const deployment = await txFactory.signDeployment({
    signer: wallet.keypair,
    mldsaSigner: wallet.mldsaKeypair,
    network,
    from: wallet.p2tr,
    bytecode,
    calldata,
    utxos,
    challenge,
    feeRate: 2,
    priorityFee: 330n,
    gasSatFee: 330n,
  });

  const fundingBroadcast = await provider.broadcastTransaction(deployment.transaction[0], false);
  if (!fundingBroadcast?.success) {
    throw new Error(`Funding broadcast failed: ${JSON.stringify(fundingBroadcast)}`);
  }

  const deployBroadcast = await provider.broadcastTransaction(deployment.transaction[1], false);
  if (!deployBroadcast?.success) {
    throw new Error(`Deploy broadcast failed: ${JSON.stringify(deployBroadcast)}`);
  }

  console.log('Funding txid:', fundingBroadcast.result);
  console.log('Deployment txid:', deployBroadcast.result);
  console.log('Contract address:', deployment.contractAddress);
  console.log('Contract pubkey:', deployment.contractPubKey);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
