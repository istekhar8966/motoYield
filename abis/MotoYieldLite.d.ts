import { Address, AddressMap, ExtendedAddressMap, SchnorrSignature } from '@btc-vision/transaction';
import { CallResult, OPNetEvent, IOP_NETContract } from 'opnet';

// ------------------------------------------------------------------
// Event Definitions
// ------------------------------------------------------------------
export type DepositEvent = {
    readonly user: Address;
    readonly lpAmount: bigint;
    readonly mintedShares: bigint;
    readonly totalShares: bigint;
};
export type WithdrawEvent = {
    readonly user: Address;
    readonly burnedShares: bigint;
    readonly lpOut: bigint;
    readonly rewardOut: bigint;
    readonly totalShares: bigint;
};
export type HarvestEvent = {
    readonly caller: Address;
    readonly harvested: bigint;
    readonly totalHarvested: bigint;
    readonly accRewardPerShare: bigint;
};
export type EmergencyWithdrawEvent = {
    readonly owner: Address;
    readonly unstakedLpAmount: bigint;
};

// ------------------------------------------------------------------
// Call Results
// ------------------------------------------------------------------

/**
 * @description Represents the result of the deposit function call.
 */
export type Deposit = CallResult<
    {
        mintedShares: bigint;
    },
    OPNetEvent<DepositEvent>[]
>;

/**
 * @description Represents the result of the withdraw function call.
 */
export type Withdraw = CallResult<
    {
        lpOut: bigint;
        rewardOut: bigint;
    },
    OPNetEvent<WithdrawEvent>[]
>;

/**
 * @description Represents the result of the harvest function call.
 */
export type Harvest = CallResult<
    {
        harvested: bigint;
    },
    OPNetEvent<HarvestEvent>[]
>;

/**
 * @description Represents the result of the emergencyWithdraw function call.
 */
export type EmergencyWithdraw = CallResult<
    {
        unstakedLp: bigint;
    },
    OPNetEvent<EmergencyWithdrawEvent>[]
>;

/**
 * @description Represents the result of the pendingReward function call.
 */
export type PendingReward = CallResult<
    {
        pendingReward: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the sharesOf function call.
 */
export type SharesOf = CallResult<
    {
        shares: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the totalShares function call.
 */
export type TotalShares = CallResult<
    {
        totalShares: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the totalDeposits function call.
 */
export type TotalDeposits = CallResult<
    {
        totalDeposits: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the totalHarvested function call.
 */
export type TotalHarvested = CallResult<
    {
        totalHarvested: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the accRewardPerShare function call.
 */
export type AccRewardPerShare = CallResult<
    {
        accRewardPerShare: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the lpToken function call.
 */
export type LpToken = CallResult<
    {
        lpToken: Address;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the rewardToken function call.
 */
export type RewardToken = CallResult<
    {
        rewardToken: Address;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the motoChef function call.
 */
export type MotoChef = CallResult<
    {
        motoChef: Address;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the poolId function call.
 */
export type PoolId = CallResult<
    {
        poolId: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the paused function call.
 */
export type Paused = CallResult<
    {
        paused: boolean;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the setRewardToken function call.
 */
export type SetRewardToken = CallResult<
    {
        success: boolean;
    },
    OPNetEvent<never>[]
>;

// ------------------------------------------------------------------
// IMotoYieldLite
// ------------------------------------------------------------------
export interface IMotoYieldLite extends IOP_NETContract {
    deposit(amount: bigint): Promise<Deposit>;
    withdraw(shareAmount: bigint): Promise<Withdraw>;
    harvest(): Promise<Harvest>;
    emergencyWithdraw(): Promise<EmergencyWithdraw>;
    pendingReward(account: Address): Promise<PendingReward>;
    sharesOf(account: Address): Promise<SharesOf>;
    totalShares(): Promise<TotalShares>;
    totalDeposits(): Promise<TotalDeposits>;
    totalHarvested(): Promise<TotalHarvested>;
    accRewardPerShare(): Promise<AccRewardPerShare>;
    lpToken(): Promise<LpToken>;
    rewardToken(): Promise<RewardToken>;
    motoChef(): Promise<MotoChef>;
    poolId(): Promise<PoolId>;
    paused(): Promise<Paused>;
    setRewardToken(newRewardToken: Address): Promise<SetRewardToken>;
}
