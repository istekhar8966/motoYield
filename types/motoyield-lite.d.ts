export interface MotoYieldLiteBinding {
  deposit(amount: bigint): Promise<bigint>;
  withdraw(shareAmount: bigint): Promise<{ lpOut: bigint; rewardOut: bigint }>;
  harvest(): Promise<bigint>;
  emergencyWithdraw(): Promise<bigint>;
  sharesOf(account: string): Promise<bigint>;
  pendingReward(account: string): Promise<bigint>;
}
