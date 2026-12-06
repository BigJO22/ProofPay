// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract ProofPayEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant REVIEW_PERIOD = 7 days;
    uint256 public constant BASIS_POINTS = 10_000;

    address public immutable admin;
    address public immutable arbitrator;

    uint256 public nextAgreementId = 1;

    mapping(address => bool) public approvedTokens;

    enum Status {
        Funded,
        Submitted,
        Disputed,
        Released,
        Refunded,
        SplitResolved
    }

    struct Agreement {
        address client;
        address freelancer;
        address token;
        bytes32 termsHash;
        uint256 amount;
        uint64 deadline;
        uint64 reviewDeadline;
        bytes32 evidenceHash;
        Status status;
    }

    mapping(uint256 => Agreement) public agreements;

    event TokenApprovalUpdated(
        address indexed token,
        bool approved
    );

    event AgreementCreated(
        uint256 indexed agreementId,
        address indexed client,
        address indexed freelancer,
        address token,
        bytes32 termsHash,
        uint256 amount,
        uint64 deadline
    );

    event EvidenceSubmitted(
        uint256 indexed agreementId,
        bytes32 evidenceHash,
        uint64 reviewDeadline
    );

    event DisputeRaised(
        uint256 indexed agreementId,
        address indexed raisedBy
    );

    event PaymentReleased(
        uint256 indexed agreementId,
        address indexed freelancer,
        uint256 amount
    );

    event RefundIssued(
        uint256 indexed agreementId,
        address indexed client,
        uint256 amount
    );

    event DisputeResolved(
        uint256 indexed agreementId,
        uint256 freelancerAmount,
        uint256 clientAmount
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Not admin");
        _;
    }

    modifier onlyArbitrator() {
        require(msg.sender == arbitrator, "Not arbitrator");
        _;
    }

    constructor(address _arbitrator) {
        require(_arbitrator != address(0), "Invalid arbitrator");

        admin = msg.sender;
        arbitrator = _arbitrator;
    }

    function setTokenAllowed(
        address token,
        bool allowed
    ) external onlyAdmin {
        require(token.code.length > 0, "Invalid token");

        approvedTokens[token] = allowed;

        emit TokenApprovalUpdated(token, allowed);
    }

    function createAgreement(
        address freelancer,
        address token,
        uint256 amount,
        bytes32 termsHash,
        uint64 deadline
    ) external nonReentrant returns (uint256 agreementId) {
        require(freelancer != address(0), "Invalid freelancer");
        require(freelancer != msg.sender, "Cannot hire yourself");
        require(token.code.length > 0, "Invalid token");
        require(approvedTokens[token], "Token not approved");
        require(amount > 0, "Amount must be positive");
        require(termsHash != bytes32(0), "Terms hash required");
        require(deadline > block.timestamp, "Invalid deadline");

        IERC20 paymentToken = IERC20(token);

        uint256 balanceBefore = paymentToken.balanceOf(address(this));

        paymentToken.safeTransferFrom(
            msg.sender,
            address(this),
            amount
        );

        uint256 balanceAfter = paymentToken.balanceOf(address(this));

        require(
            balanceAfter - balanceBefore == amount,
            "Incorrect amount received"
        );

        agreementId = nextAgreementId++;

        agreements[agreementId] = Agreement({
            client: msg.sender,
            freelancer: freelancer,
            token: token,
            termsHash: termsHash,
            amount: amount,
            deadline: deadline,
            reviewDeadline: 0,
            evidenceHash: bytes32(0),
            status: Status.Funded
        });

        emit AgreementCreated(
            agreementId,
            msg.sender,
            freelancer,
            token,
            termsHash,
            amount,
            deadline
        );
    }

    function submitEvidence(
        uint256 agreementId,
        bytes32 evidenceHash
    ) external {
        Agreement storage agreement = agreements[agreementId];

        require(msg.sender == agreement.freelancer, "Only freelancer");
        require(agreement.status == Status.Funded, "Agreement not funded");
        require(block.timestamp <= agreement.deadline, "Submission deadline passed");
        require(evidenceHash != bytes32(0), "Evidence hash required");

        agreement.evidenceHash = evidenceHash;
        agreement.reviewDeadline = uint64(block.timestamp + REVIEW_PERIOD);
        agreement.status = Status.Submitted;

        emit EvidenceSubmitted(
            agreementId,
            evidenceHash,
            agreement.reviewDeadline
        );
    }

    function approveAndRelease(
        uint256 agreementId
    ) external nonReentrant {
        Agreement storage agreement = agreements[agreementId];

        require(msg.sender == agreement.client, "Only client");
        require(agreement.status == Status.Submitted, "Work not submitted");

        agreement.status = Status.Released;

        IERC20(agreement.token).safeTransfer(
    agreement.freelancer,
    agreement.amount
);

        emit PaymentReleased(
            agreementId,
            agreement.freelancer,
            agreement.amount
        );
    }

    function raiseDispute(uint256 agreementId) external {
        Agreement storage agreement = agreements[agreementId];

        require(
            msg.sender == agreement.client ||
            msg.sender == agreement.freelancer,
            "Not a party"
        );

        require(agreement.status == Status.Submitted, "Agreement not submitted");
        require(block.timestamp <= agreement.reviewDeadline, "Review period ended");

        agreement.status = Status.Disputed;

        emit DisputeRaised(agreementId, msg.sender);
    }

    function resolveDispute(
        uint256 agreementId,
        uint256 freelancerBps
    ) external onlyArbitrator nonReentrant {
        Agreement storage agreement = agreements[agreementId];

        require(agreement.status == Status.Disputed, "No active dispute");
        require(freelancerBps <= BASIS_POINTS, "Invalid percentage");

        uint256 freelancerAmount =
            (agreement.amount * freelancerBps) / BASIS_POINTS;

        uint256 clientAmount = agreement.amount - freelancerAmount;

        agreement.status =
            freelancerAmount == agreement.amount
                ? Status.Released
                : clientAmount == agreement.amount
                    ? Status.Refunded
                    : Status.SplitResolved;

        IERC20 paymentToken = IERC20(agreement.token);

        if (freelancerAmount > 0) {
            paymentToken.safeTransfer(
                agreement.freelancer,
                freelancerAmount
            );
        }

        if (clientAmount > 0) {
            paymentToken.safeTransfer(
                agreement.client,
                clientAmount
            );
        }

        emit DisputeResolved(
            agreementId,
            freelancerAmount,
            clientAmount
        );
    }

    function refundAfterMissedDeadline(
        uint256 agreementId
    ) external nonReentrant {
        Agreement storage agreement = agreements[agreementId];

        require(msg.sender == agreement.client, "Only client");
        require(agreement.status == Status.Funded, "Agreement not eligible");
        require(block.timestamp > agreement.deadline, "Deadline not passed");

        agreement.status = Status.Refunded;

        IERC20(agreement.token).safeTransfer(
            agreement.client,
            agreement.amount
        );

        emit RefundIssued(
            agreementId,
            agreement.client,
            agreement.amount
        );
    }

    function claimAfterReviewPeriod(
        uint256 agreementId
    ) external nonReentrant {
        Agreement storage agreement = agreements[agreementId];

        require(msg.sender == agreement.freelancer, "Only freelancer");
        require(agreement.status == Status.Submitted, "Agreement not eligible");
        require(block.timestamp > agreement.reviewDeadline, "Review period active");

        agreement.status = Status.Released;

        IERC20(agreement.token).safeTransfer(
            agreement.freelancer,
            agreement.amount
        );

        emit PaymentReleased(
            agreementId,
            agreement.freelancer,
            agreement.amount
        );
    }
}