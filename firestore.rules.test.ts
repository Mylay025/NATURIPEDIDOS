import assert from 'node:assert/strict';

type AuthContext = {
  uid: string;
  token: {
    email: string;
    email_verified: boolean;
  };
} | null;

interface RuleSimInput {
  collection: 'catalog_overrides' | 'admin_access' | 'other';
  docId: string;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: AuthContext;
  incoming?: Record<string, unknown>;
  existing?: Record<string, unknown>;
  serverTime?: string;
}

const ADMIN_EMAIL = 'mmacedo2025@gmail.com';
const SERVER_TIME = '2026-12-02T23:30:00Z';

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isAdmin(auth: AuthContext): boolean {
  return Boolean(auth && auth.token.email_verified === true && auth.token.email === ADMIN_EMAIL);
}

function hasAllKeys(data: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((k) => Object.prototype.hasOwnProperty.call(data, k));
}

function hasOnlyKeys(data: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(data).every((k) => keys.includes(k));
}

function affectedKeysOnly(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  allowed: string[]
): boolean {
  const allKeys = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  for (const key of allKeys) {
    if (JSON.stringify(incoming[key]) !== JSON.stringify(existing[key]) && !allowed.includes(key)) {
      return false;
    }
  }
  return true;
}

function isValidCatalogOverrides(
  data: Record<string, unknown> | undefined,
  auth: AuthContext,
  serverTime: string
): boolean {
  if (!data || !auth) return false;
  const keys = ['overrides', 'updatedAt', 'updatedBy'];
  if (!hasAllKeys(data, keys) || !hasOnlyKeys(data, keys)) return false;

  const { overrides, updatedAt, updatedBy } = data;
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return false;
  if (Object.keys(overrides).length > 500) return false;

  if (updatedAt !== serverTime) return false;
  if (
    typeof updatedBy !== 'string' ||
    updatedBy.length < 1 ||
    updatedBy.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(updatedBy) ||
    updatedBy !== auth.uid
  ) {
    return false;
  }
  return true;
}

function isValidAdminAccessConfig(
  data: Record<string, unknown> | undefined,
  auth: AuthContext,
  serverTime: string
): boolean {
  if (!data || !auth) return false;
  const keys = [
    'username',
    'passwordHash',
    'salt',
    'iterations',
    'mustChangePassword',
    'updatedAt',
    'updatedBy',
  ];
  if (!hasAllKeys(data, keys) || !hasOnlyKeys(data, keys)) return false;

  const { username, passwordHash, salt, iterations, mustChangePassword, updatedAt, updatedBy } = data;
  if (
    typeof username !== 'string' ||
    username !== 'Natury' ||
    username.length < 3 ||
    username.length > 32 ||
    !/^[a-zA-Z0-9_-]+$/.test(username)
  ) {
    return false;
  }
  if (typeof passwordHash !== 'string' || passwordHash.length !== 64 || !/^[a-f0-9]+$/.test(passwordHash)) {
    return false;
  }
  if (typeof salt !== 'string' || salt.length !== 32 || !/^[a-f0-9]+$/.test(salt)) {
    return false;
  }
  if (typeof iterations !== 'number' || !Number.isInteger(iterations) || iterations < 100000 || iterations > 500000) {
    return false;
  }
  if (typeof mustChangePassword !== 'boolean') return false;
  if (updatedAt !== serverTime) return false;
  if (
    typeof updatedBy !== 'string' ||
    updatedBy.length < 1 ||
    updatedBy.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(updatedBy) ||
    updatedBy !== auth.uid
  ) {
    return false;
  }
  return true;
}

function evaluateRules(input: RuleSimInput): 'ALLOW' | 'PERMISSION_DENIED' {
  const serverTime = input.serverTime ?? SERVER_TIME;

  if (input.collection === 'catalog_overrides') {
    if (input.op === 'get') {
      return isValidId(input.docId) && input.docId === 'main' ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (input.op === 'list' || input.op === 'delete') return 'PERMISSION_DENIED';
    if (input.op === 'create') {
      return isAdmin(input.auth) &&
        isValidId(input.docId) &&
        input.docId === 'main' &&
        isValidCatalogOverrides(input.incoming, input.auth, serverTime)
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (input.op === 'update') {
      return isAdmin(input.auth) &&
        isValidId(input.docId) &&
        input.docId === 'main' &&
        Boolean(input.existing) &&
        isValidCatalogOverrides(input.incoming, input.auth, serverTime) &&
        affectedKeysOnly(input.incoming!, input.existing!, ['overrides', 'updatedAt', 'updatedBy'])
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
  }

  if (input.collection === 'admin_access') {
    if (input.op === 'get') {
      return isAdmin(input.auth) && isValidId(input.docId) && input.docId === 'config'
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (input.op === 'list' || input.op === 'delete') return 'PERMISSION_DENIED';
    if (input.op === 'create') {
      return isAdmin(input.auth) &&
        isValidId(input.docId) &&
        input.docId === 'config' &&
        isValidAdminAccessConfig(input.incoming, input.auth, serverTime)
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (input.op === 'update') {
      return isAdmin(input.auth) &&
        isValidId(input.docId) &&
        input.docId === 'config' &&
        Boolean(input.existing) &&
        isValidAdminAccessConfig(input.incoming, input.auth, serverTime) &&
        input.incoming!.username === input.existing!.username &&
        affectedKeysOnly(input.incoming!, input.existing!, [
          'passwordHash',
          'salt',
          'iterations',
          'mustChangePassword',
          'updatedAt',
          'updatedBy',
        ])
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
  }

  return 'PERMISSION_DENIED';
}

const adminAuth: AuthContext = {
  uid: 'admin-uid-123',
  token: { email: ADMIN_EMAIL, email_verified: true },
};
const attackerAuth: AuthContext = {
  uid: 'attacker-uid-999',
  token: { email: 'attacker@gmail.com', email_verified: true },
};
const unverifiedSpoofAuth: AuthContext = {
  uid: 'spoof-uid-000',
  token: { email: ADMIN_EMAIL, email_verified: false },
};

const validOverridePayload = {
  overrides: { 'frutas-tomate': { priceCents: 1690 }, 'frutas-abacate': { active: false } },
  updatedAt: SERVER_TIME,
  updatedBy: adminAuth.uid,
};

const validAdminConfigPayload = {
  username: 'Natury',
  passwordHash: 'a'.repeat(64),
  salt: 'b'.repeat(32),
  iterations: 210000,
  mustChangePassword: true,
  updatedAt: SERVER_TIME,
  updatedBy: adminAuth.uid,
};

// Dirty Dozen Tests -> ALL must return PERMISSION_DENIED
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: null, incoming: validOverridePayload }),
  'PERMISSION_DENIED',
  '1. Unauthenticated write must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: attackerAuth, incoming: { ...validOverridePayload, updatedBy: attackerAuth.uid } }),
  'PERMISSION_DENIED',
  '2. Non-admin write must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: unverifiedSpoofAuth, incoming: { ...validOverridePayload, updatedBy: unverifiedSpoofAuth.uid } }),
  'PERMISSION_DENIED',
  '3. Unverified email spoof must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'other_doc', op: 'create', auth: adminAuth, incoming: validOverridePayload }),
  'PERMISSION_DENIED',
  '4. Arbitrary doc ID must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: adminAuth, incoming: { ...validOverridePayload, isAdmin: true } }),
  'PERMISSION_DENIED',
  '5. Ghost/shadow field must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: adminAuth, incoming: { ...validOverridePayload, updatedAt: '1999-01-01T00:00:00Z' } }),
  'PERMISSION_DENIED',
  '6. Client-spoofed timestamp must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: adminAuth, incoming: { ...validOverridePayload, updatedBy: 'spoof-uid' } }),
  'PERMISSION_DENIED',
  '7. UID spoofing on updatedBy must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'list', auth: adminAuth }),
  'PERMISSION_DENIED',
  '8a. Blanket list on catalog_overrides must fail'
);
assert.equal(
  evaluateRules({ collection: 'admin_access', docId: 'config', op: 'list', auth: adminAuth }),
  'PERMISSION_DENIED',
  '8b. Blanket list on admin_access must fail'
);
assert.equal(
  evaluateRules({ collection: 'admin_access', docId: 'config', op: 'get', auth: attackerAuth }),
  'PERMISSION_DENIED',
  '9. Non-admin read of admin_access/config must fail'
);
assert.equal(
  evaluateRules({
    collection: 'admin_access',
    docId: 'config',
    op: 'update',
    auth: adminAuth,
    existing: validAdminConfigPayload,
    incoming: { ...validAdminConfigPayload, username: 'Hacker' },
  }),
  'PERMISSION_DENIED',
  '10. Immutable username mutation must fail'
);
assert.equal(
  evaluateRules({
    collection: 'admin_access',
    docId: 'config',
    op: 'create',
    auth: adminAuth,
    incoming: { ...validAdminConfigPayload, passwordHash: 'plaintext', iterations: 10 },
  }),
  'PERMISSION_DENIED',
  '11. Weak hash / iterations payload must fail'
);
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'delete', auth: adminAuth }),
  'PERMISSION_DENIED',
  '12. Delete must fail'
);

// Valid Positive Cases -> MUST ALLOW
assert.equal(evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'get', auth: null }), 'ALLOW');
assert.equal(
  evaluateRules({ collection: 'catalog_overrides', docId: 'main', op: 'create', auth: adminAuth, incoming: validOverridePayload }),
  'ALLOW'
);
assert.equal(
  evaluateRules({
    collection: 'catalog_overrides',
    docId: 'main',
    op: 'update',
    auth: adminAuth,
    existing: validOverridePayload,
    incoming: { ...validOverridePayload, overrides: { 'frutas-tomate': { priceCents: 1800 } } },
  }),
  'ALLOW'
);
assert.equal(evaluateRules({ collection: 'admin_access', docId: 'config', op: 'get', auth: adminAuth }), 'ALLOW');
assert.equal(
  evaluateRules({ collection: 'admin_access', docId: 'config', op: 'create', auth: adminAuth, incoming: validAdminConfigPayload }),
  'ALLOW'
);
assert.equal(
  evaluateRules({
    collection: 'admin_access',
    docId: 'config',
    op: 'update',
    auth: adminAuth,
    existing: validAdminConfigPayload,
    incoming: { ...validAdminConfigPayload, mustChangePassword: false },
  }),
  'ALLOW'
);

console.log('ALL DIRTY DOZEN & POSITIVE RULE ASSERTIONS PASSED (19/19).');
