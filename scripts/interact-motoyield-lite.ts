/*
Sample interaction flow for MotoYieldLite on OP_NET testnet.
Replace binding/client calls with your generated SDK methods.
*/

async function main(): Promise<void> {
  const sharesToWithdraw = 500_000n;
  const depositAmount = 1_000_000n;

  // const contract = await MotoYieldLite.at('tb1p...contract', signer);

  // 1) Deposit LP (after LP approve)
  // const mintedShares = await contract.deposit(depositAmount).sendTransaction();

  // 2) Manual harvest
  // await contract.harvest().sendTransaction();

  // 3) Partial withdraw by shares
  // const partial = await contract.withdraw(sharesToWithdraw).sendTransaction();

  // 4) Full withdraw remaining shares
  // const me = await signer.getAddress();
  // const remainingShares = await contract.sharesOf(me);
  // if (remainingShares > 0n) {
  //   await contract.withdraw(remainingShares).sendTransaction();
  // }

  console.log('Interaction template complete. Plug in your generated bindings.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
