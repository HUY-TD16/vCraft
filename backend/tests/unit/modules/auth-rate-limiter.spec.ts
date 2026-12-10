import { describe, expect, it } from 'vitest';
import { ApiProblem } from '../../../src/common/http/filters/api-problem';
import { AuthRateLimiterService } from '../../../src/modules/identity/application/services/auth-rate-limiter.service';

describe('AuthRateLimiterService', () => {
  it('blocks (IP, username) pair for 15 minutes after 5 failures without blocking other usernames', () => {
    let now = 1_000_000;
    const limiter = new AuthRateLimiterService(() => now);

    for (let i = 0; i < 5; i++) {
      limiter.assertAllowed('10.0.0.1', 'Buyer_Test');
      limiter.recordFailure('10.0.0.1', 'buyer_test');
    }

    let caught: unknown;
    try {
      limiter.assertAllowed('10.0.0.1', 'BUYER_TEST');
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiProblem);
    expect((caught as ApiProblem).code).toBe('RATE_LIMIT_EXCEEDED');
    expect((caught as ApiProblem).retryAfter).toBe(900);

    expect(() => limiter.assertAllowed('10.0.0.1', 'other_user')).not.toThrow();
    expect(() => limiter.assertAllowed('10.0.0.2', 'buyer_test')).not.toThrow();

    now += 5 * 60 * 1000;
    expect(() => limiter.assertAllowed('10.0.0.1', 'buyer_test')).toThrow(ApiProblem);

    now += 10 * 60 * 1000;
    expect(() => limiter.assertAllowed('10.0.0.1', 'buyer_test')).not.toThrow();
  });

  it('blocks IP across all usernames after 30 failures within 15 minutes', () => {
    let now = 2_000_000;
    const limiter = new AuthRateLimiterService(() => now);

    for (let i = 0; i < 30; i++) {
      limiter.assertAllowed('10.0.0.9', `user_${i}`);
      limiter.recordFailure('10.0.0.9', `user_${i}`);
    }

    expect(() => limiter.assertAllowed('10.0.0.9', 'fresh_user')).toThrow(ApiProblem);
    expect(() => limiter.assertAllowed('10.0.0.10', 'fresh_user')).not.toThrow();

    now += 15 * 60 * 1000;
    expect(() => limiter.assertAllowed('10.0.0.9', 'fresh_user')).not.toThrow();
  });

  it('clears only pair counter on success and preserves IP failure counter', () => {
    const now = 3_000_000;
    const limiter = new AuthRateLimiterService(() => now);

    for (let i = 0; i < 4; i++) {
      limiter.recordFailure('10.0.0.5', 'alice');
    }
    limiter.recordSuccess('10.0.0.5', 'alice');

    for (let i = 0; i < 4; i++) {
      limiter.recordFailure('10.0.0.5', 'alice');
    }
    expect(() => limiter.assertAllowed('10.0.0.5', 'alice')).not.toThrow();

    for (let i = 0; i < 22; i++) {
      limiter.recordFailure('10.0.0.5', `bob_${i}`);
    }
    expect(() => limiter.assertAllowed('10.0.0.5', 'charlie')).toThrow(ApiProblem);
  });
});
