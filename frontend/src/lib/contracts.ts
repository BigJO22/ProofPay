import { defineChain } from 'viem'

export const xLayerTestnet = defineChain({
  id: 1952,
  name: 'X Layer Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'OKB',
    symbol: 'OKB',
  },
  rpcUrls: {
    default: {
      http: ['https://testrpc.xlayer.tech/terigon'],
    },
  },
  testnet: true,
})

export const ESCROW_ADDRESS =
  '0xeaFa831805d70A7126C99e393d91B02a73831576' as const

export const TOKEN_ADDRESS =
  '0x646c05d829444d196F92b22A76Cba3D2bCE792AA' as const

export const tokenAbi = [
  {
    type: 'function',
    name: 'decimals',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'mint',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const

export const escrowAbi = [
  {
    type: 'function',
    name: 'nextAgreementId',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'agreements',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'uint256' }],
    outputs: [
      { name: 'client', type: 'address' },
      { name: 'freelancer', type: 'address' },
      { name: 'token', type: 'address' },
      { name: 'termsHash', type: 'bytes32' },
      { name: 'amount', type: 'uint256' },
      { name: 'deadline', type: 'uint64' },
      { name: 'reviewDeadline', type: 'uint64' },
      { name: 'evidenceHash', type: 'bytes32' },
      { name: 'status', type: 'uint8' },
    ],
  },
  {
    type: 'function',
    name: 'createAgreement',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'freelancer', type: 'address' },
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'termsHash', type: 'bytes32' },
      { name: 'deadline', type: 'uint64' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'submitEvidence',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'agreementId', type: 'uint256' },
      { name: 'evidenceHash', type: 'bytes32' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'approveAndRelease',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agreementId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'raiseDispute',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agreementId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'refundAfterMissedDeadline',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agreementId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'claimAfterReviewPeriod',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agreementId', type: 'uint256' }],
    outputs: [],
  },

  // Escrow events
  {
    type: 'event',
    name: 'AgreementCreated',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'client', type: 'address', indexed: true },
      { name: 'freelancer', type: 'address', indexed: true },
      { name: 'token', type: 'address', indexed: false },
      { name: 'termsHash', type: 'bytes32', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'deadline', type: 'uint64', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'EvidenceSubmitted',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'evidenceHash', type: 'bytes32', indexed: false },
      { name: 'reviewDeadline', type: 'uint64', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DisputeRaised',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'raisedBy', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'PaymentReleased',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'freelancer', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'RefundIssued',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'client', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DisputeResolved',
    anonymous: false,
    inputs: [
      { name: 'agreementId', type: 'uint256', indexed: true },
      { name: 'freelancerAmount', type: 'uint256', indexed: false },
      { name: 'clientAmount', type: 'uint256', indexed: false },
    ],
  },
] as const