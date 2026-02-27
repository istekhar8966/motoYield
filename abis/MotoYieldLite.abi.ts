import { ABIDataTypes, BitcoinAbiTypes, OP_NET_ABI } from 'opnet';

export const MotoYieldLiteEvents = [
    {
        name: 'Deposit',
        values: [
            { name: 'user', type: ABIDataTypes.ADDRESS },
            { name: 'lpAmount', type: ABIDataTypes.UINT256 },
            { name: 'mintedShares', type: ABIDataTypes.UINT256 },
            { name: 'totalShares', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Event,
    },
    {
        name: 'Withdraw',
        values: [
            { name: 'user', type: ABIDataTypes.ADDRESS },
            { name: 'burnedShares', type: ABIDataTypes.UINT256 },
            { name: 'lpOut', type: ABIDataTypes.UINT256 },
            { name: 'rewardOut', type: ABIDataTypes.UINT256 },
            { name: 'totalShares', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Event,
    },
    {
        name: 'Harvest',
        values: [
            { name: 'caller', type: ABIDataTypes.ADDRESS },
            { name: 'harvested', type: ABIDataTypes.UINT256 },
            { name: 'totalHarvested', type: ABIDataTypes.UINT256 },
            { name: 'accRewardPerShare', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Event,
    },
    {
        name: 'EmergencyWithdraw',
        values: [
            { name: 'owner', type: ABIDataTypes.ADDRESS },
            { name: 'unstakedLpAmount', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Event,
    },
];

export const MotoYieldLiteAbi = [
    {
        name: 'deposit',
        inputs: [{ name: 'amount', type: ABIDataTypes.UINT256 }],
        outputs: [{ name: 'mintedShares', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'withdraw',
        inputs: [{ name: 'shareAmount', type: ABIDataTypes.UINT256 }],
        outputs: [
            { name: 'lpOut', type: ABIDataTypes.UINT256 },
            { name: 'rewardOut', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'harvest',
        inputs: [],
        outputs: [{ name: 'harvested', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'emergencyWithdraw',
        inputs: [],
        outputs: [{ name: 'unstakedLp', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'pendingReward',
        inputs: [{ name: 'account', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'pendingReward', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'sharesOf',
        inputs: [{ name: 'account', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'shares', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'totalShares',
        inputs: [],
        outputs: [{ name: 'totalShares', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'totalDeposits',
        inputs: [],
        outputs: [{ name: 'totalDeposits', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'totalHarvested',
        inputs: [],
        outputs: [{ name: 'totalHarvested', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'accRewardPerShare',
        inputs: [],
        outputs: [{ name: 'accRewardPerShare', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'lpToken',
        inputs: [],
        outputs: [{ name: 'lpToken', type: ABIDataTypes.ADDRESS }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'rewardToken',
        inputs: [],
        outputs: [{ name: 'rewardToken', type: ABIDataTypes.ADDRESS }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'motoChef',
        inputs: [],
        outputs: [{ name: 'motoChef', type: ABIDataTypes.ADDRESS }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'poolId',
        inputs: [],
        outputs: [{ name: 'poolId', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'paused',
        inputs: [],
        outputs: [{ name: 'paused', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'setRewardToken',
        inputs: [{ name: 'newRewardToken', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    ...MotoYieldLiteEvents,
    ...OP_NET_ABI,
];

export default MotoYieldLiteAbi;
