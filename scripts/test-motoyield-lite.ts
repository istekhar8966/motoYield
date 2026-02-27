import assert from 'node:assert/strict';

const PRECISION = 1_000_000_000_000n;

type Account = string;

class VaultSim {
  totalShares = 0n;
  totalDeposits = 0n;
  totalHarvested = 0n;
  accRewardPerShare = 0n;
  paused = false;

  shares = new Map<Account, bigint>();
  rewardDebt = new Map<Account, bigint>();
  pending = new Map<Account, bigint>();

  private get(map: Map<Account, bigint>, user: Account): bigint {
    return map.get(user) ?? 0n;
  }

  private accrued(user: Account): bigint {
    return (this.get(this.shares, user) * this.accRewardPerShare) / PRECISION;
  }

  private accrue(user: Account): void {
    const accrued = this.accrued(user);
    const debt = this.get(this.rewardDebt, user);
    if (accrued > debt) {
      this.pending.set(user, this.get(this.pending, user) + (accrued - debt));
    }
    this.rewardDebt.set(user, accrued);
  }

  deposit(user: Account, amount: bigint): bigint {
    assert(amount > 0n, 'amount > 0');
    assert(!this.paused, 'not paused');

    this.accrue(user);

    let mintedShares = amount;
    if (this.totalShares > 0n && this.totalDeposits > 0n) {
      mintedShares = (amount * this.totalShares) / this.totalDeposits;
    }
    assert(mintedShares > 0n, 'minted shares > 0');

    this.shares.set(user, this.get(this.shares, user) + mintedShares);
    this.totalShares += mintedShares;
    this.totalDeposits += amount;
    this.rewardDebt.set(user, this.accrued(user));

    return mintedShares;
  }

  harvest(reward: bigint): void {
    assert(reward >= 0n, 'reward >= 0');
    assert(this.totalShares > 0n, 'shares exist');
    if (reward > 0n) {
      this.accRewardPerShare += (reward * PRECISION) / this.totalShares;
      this.totalHarvested += reward;
    }
  }

  withdraw(user: Account, sharesToBurn: bigint): { lpOut: bigint; rewardOut: bigint } {
    assert(sharesToBurn > 0n, 'shares > 0');
    assert(!this.paused, 'not paused');

    const userShares = this.get(this.shares, user);
    assert(userShares >= sharesToBurn, 'enough shares');

    this.accrue(user);

    const lpOut = (sharesToBurn * this.totalDeposits) / this.totalShares;
    assert(lpOut > 0n, 'lpOut > 0');

    this.shares.set(user, userShares - sharesToBurn);
    this.totalShares -= sharesToBurn;
    this.totalDeposits -= lpOut;

    const rewardOut = this.get(this.pending, user);
    this.pending.set(user, 0n);
    this.rewardDebt.set(user, this.accrued(user));

    return { lpOut, rewardOut };
  }

  emergencyWithdraw(): void {
    this.paused = true;
  }
}

function testDepositAndStake(): void {
  const v = new VaultSim();
  const minted = v.deposit('alice', 1_000n);
  assert.equal(minted, 1_000n);
  assert.equal(v.totalShares, 1_000n);
  assert.equal(v.totalDeposits, 1_000n);
}

function testRewardAccumulationSingleUser(): void {
  const v = new VaultSim();
  v.deposit('alice', 1_000n);
  v.harvest(200n);
  const out = v.withdraw('alice', 1_000n);
  assert.equal(out.lpOut, 1_000n);
  assert.equal(out.rewardOut, 200n);
}

function testMultipleUsersFairness(): void {
  const v = new VaultSim();

  v.deposit('alice', 1_000n);
  v.harvest(100n); // only Alice should benefit
  v.deposit('bob', 1_000n);
  v.harvest(100n); // Alice/Bob split this equally

  const alice = v.withdraw('alice', v.shares.get('alice')!);
  const bob = v.withdraw('bob', v.shares.get('bob')!);

  assert.equal(alice.rewardOut, 150n);
  assert.equal(bob.rewardOut, 50n);
}

function testPartialWithdraw(): void {
  const v = new VaultSim();

  v.deposit('alice', 1_000n);
  v.harvest(300n);

  const half = v.shares.get('alice')! / 2n;
  const first = v.withdraw('alice', half);

  assert.equal(first.lpOut, 500n);
  assert.equal(first.rewardOut, 300n);

  const second = v.withdraw('alice', v.shares.get('alice')!);
  assert.equal(second.lpOut, 500n);
  assert.equal(second.rewardOut, 0n);
}

function testEmergencyWithdrawPause(): void {
  const v = new VaultSim();
  v.deposit('alice', 100n);
  v.emergencyWithdraw();
  assert.throws(() => v.deposit('bob', 100n));
}

function run(): void {
  testDepositAndStake();
  testRewardAccumulationSingleUser();
  testMultipleUsersFairness();
  testPartialWithdraw();
  testEmergencyWithdrawPause();
  console.log('All MotoYieldLite accounting tests passed');
}

run();
