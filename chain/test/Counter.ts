import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

describe("ProofPayEscrow", async function () {
  const { viem } = await network.create();

  const testClient = await viem.getTestClient();
  const publicClient = await viem.getPublicClient();

  async function deployFixture() {
    const [
      deployer,
      client,
      freelancer,
      arbitrator,
      outsider,
    ] = await viem.getWalletClients();

    const token = await viem.deployContract("MockUSDT");

    const escrow = await viem.deployContract(
      "ProofPayEscrow",
      [arbitrator.account.address],
    );

    // Approve MockUSDT for escrow payments.
    await escrow.write.setTokenAllowed(
      [token.address, true],
      { account: deployer.account },
    );

    return {
      deployer,
      client,
      freelancer,
      arbitrator,
      outsider,
      token,
      escrow,
    };
  }

  async function createFundedAgreement(
    fixture: Awaited<ReturnType<typeof deployFixture>>,
  ) {
    const { client, freelancer, token, escrow } = fixture;

    const amount = 25_000_000n;

    const latestBlock = await publicClient.getBlock();
    const deadline = latestBlock.timestamp + 86400n;

    const termsHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await token.write.mint([
      client.account.address,
      amount,
    ]);

    await token.write.approve(
      [escrow.address, amount],
      { account: client.account },
    );

    await escrow.write.createAgreement(
      [
        freelancer.account.address,
        token.address,
        amount,
        termsHash,
        deadline,
      ],
      { account: client.account },
    );

    return amount;
  }

  // TEST 1: Token approval security

  it("should reject token approval by an unauthorized account", async function () {
    const fixture = await deployFixture();
    const { escrow, token, outsider } = fixture;

    await assert.rejects(
      escrow.write.setTokenAllowed(
        [token.address, false],
        { account: outsider.account },
      ),
    );
  });

  // TEST 2: Reject unapproved tokens

  it("should reject agreements using an unapproved token", async function () {
    const fixture = await deployFixture();
    const { client, freelancer, escrow } = fixture;

    const unapprovedToken = await viem.deployContract("MockUSDT");

    const amount = 25_000_000n;
    const latestBlock = await publicClient.getBlock();
    const deadline = latestBlock.timestamp + 86400n;
    const termsHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await unapprovedToken.write.mint(
      [client.account.address, amount],
    );

    await unapprovedToken.write.approve(
      [escrow.address, amount],
      { account: client.account },
    );

    await assert.rejects(
      escrow.write.createAgreement(
        [
          freelancer.account.address,
          unapprovedToken.address,
          amount,
          termsHash,
          deadline,
        ],
        { account: client.account },
      ),
    );
  });

  // TEST 3: Create and fund agreement

  it("should create and fund an agreement", async function () {
    const fixture = await deployFixture();
    const { token, escrow } = fixture;

    const amount = await createFundedAgreement(fixture);

    assert.equal(
      await token.read.balanceOf([escrow.address]),
      amount,
    );
  });

  // TEST 4: Release payment

  it("should release payment after client approval", async function () {
    const fixture = await deployFixture();
    const { client, freelancer, token, escrow } = fixture;

    const amount = await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await escrow.write.approveAndRelease(
      [1n],
      { account: client.account },
    );

    assert.equal(
      await token.read.balanceOf([
        freelancer.account.address,
      ]),
      amount,
    );

    assert.equal(
      await token.read.balanceOf([escrow.address]),
      0n,
    );
  });

  // TEST 5: Resolve dispute and split funds

  it("should split funds when an arbitrator resolves a dispute", async function () {
    const fixture = await deployFixture();

    const {
      client,
      freelancer,
      arbitrator,
      token,
      escrow,
    } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"cd".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await escrow.write.raiseDispute(
      [1n],
      { account: freelancer.account },
    );

    await escrow.write.resolveDispute(
      [1n, 6000n],
      { account: arbitrator.account },
    );

    assert.equal(
      await token.read.balanceOf([
        freelancer.account.address,
      ]),
      15_000_000n,
    );

    assert.equal(
      await token.read.balanceOf([
        client.account.address,
      ]),
      10_000_000n,
    );

    assert.equal(
      await token.read.balanceOf([escrow.address]),
      0n,
    );
  });

  // TEST 6: Reject unauthorized arbitrator

  it("should reject dispute resolution by an unauthorized account", async function () {
    const fixture = await deployFixture();

    const { freelancer, outsider, escrow } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ef".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await escrow.write.raiseDispute(
      [1n],
      { account: freelancer.account },
    );

    await assert.rejects(
      escrow.write.resolveDispute(
        [1n, 10_000n],
        { account: outsider.account },
      ),
    );
  });

  // TEST 7: Only freelancer can submit evidence

  it("should reject evidence submission by anyone other than the freelancer", async function () {
    const fixture = await deployFixture();
    const { client, escrow } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await assert.rejects(
      escrow.write.submitEvidence(
        [1n, evidenceHash],
        { account: client.account },
      ),
    );
  });

  // TEST 8: Reject empty evidence hash

  it("should reject an empty evidence hash", async function () {
    const fixture = await deployFixture();
    const { freelancer, escrow } = fixture;

    await createFundedAgreement(fixture);

    await assert.rejects(
      escrow.write.submitEvidence(
        [
          1n,
          `0x${"00".repeat(32)}` as `0x${string}`,
        ],
        { account: freelancer.account },
      ),
    );
  });

  // TEST 9: Reject unauthorized payment release

  it("should reject payment release by an outsider", async function () {
    const fixture = await deployFixture();
    const { freelancer, outsider, escrow } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await assert.rejects(
      escrow.write.approveAndRelease(
        [1n],
        { account: outsider.account },
      ),
    );
  });

  // TEST 10: Reject disputes from outsiders

  it("should reject disputes raised by outsiders", async function () {
    const fixture = await deployFixture();
    const { freelancer, outsider, escrow } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await assert.rejects(
      escrow.write.raiseDispute(
        [1n],
        { account: outsider.account },
      ),
    );
  });

  // TEST 11: Reject dispute percentages above 100%

  it("should reject dispute resolutions above 100%", async function () {
    const fixture = await deployFixture();
    const { freelancer, arbitrator, escrow } = fixture;

    await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await escrow.write.raiseDispute(
      [1n],
      { account: freelancer.account },
    );

    await assert.rejects(
      escrow.write.resolveDispute(
        [1n, 10_001n],
        { account: arbitrator.account },
      ),
    );
  });

  // TEST 12: Refund after missed deadline

  it("should refund the client when the freelancer misses the deadline", async function () {
    const fixture = await deployFixture();
    const { client, token, escrow } = fixture;

    const amount = await createFundedAgreement(fixture);

    await testClient.increaseTime({ seconds: 86401 });
    await testClient.mine({ blocks: 1 });

    await escrow.write.refundAfterMissedDeadline(
      [1n],
      { account: client.account },
    );

    assert.equal(
      await token.read.balanceOf([client.account.address]),
      amount,
    );

    assert.equal(
      await token.read.balanceOf([escrow.address]),
      0n,
    );
  });

  // TEST 13: Freelancer claims after review period

  it("should allow freelancer to claim payment after the review period", async function () {
    const fixture = await deployFixture();
    const { freelancer, token, escrow } = fixture;

    const amount = await createFundedAgreement(fixture);

    const evidenceHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    await escrow.write.submitEvidence(
      [1n, evidenceHash],
      { account: freelancer.account },
    );

    await testClient.increaseTime({
      seconds: 7 * 86400 + 1,
    });

    await testClient.mine({ blocks: 1 });

    await escrow.write.claimAfterReviewPeriod(
      [1n],
      { account: freelancer.account },
    );

    assert.equal(
      await token.read.balanceOf([
        freelancer.account.address,
      ]),
      amount,
    );

    assert.equal(
      await token.read.balanceOf([escrow.address]),
      0n,
    );
  });

  // TEST 14: Terms hash is permanently stored

  it("should permanently store the agreement terms hash", async function () {
    const fixture = await deployFixture();
    const { escrow } = fixture;

    await createFundedAgreement(fixture);

    const expectedTermsHash =
      `0x${"ab".repeat(32)}` as `0x${string}`;

    const agreement = await escrow.read.agreements([1n]);

    assert.equal(agreement[3], expectedTermsHash);
  });
});