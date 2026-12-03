import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseInitError,
  handleFirestoreError,
  OperationType,
} from '../firebase.ts';

export const ADMIN_USERNAME = 'Naturi';
export const ADMIN_OWNER_EMAIL = 'mmacedo2025@gmail.com';
export const ADMIN_ACCESS_COLLECTION = 'admin_access';
export const ADMIN_ACCESS_DOC_ID = 'config';
export const ADMIN_ACCESS_PATH = `${ADMIN_ACCESS_COLLECTION}/${ADMIN_ACCESS_DOC_ID}`;

const PBKDF2_ITERATIONS = 210_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

export interface AdminAccessConfigDoc {
  username: string;
  passwordHash: string;
  salt: string;
  iterations: number;
  mustChangePassword: boolean;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function derivePasswordHashHex(
  password: string,
  saltHex: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = new ArrayBuffer(saltBytes.byteLength);
  new Uint8Array(saltBuffer).set(saltBytes);

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    HASH_BITS
  );

  return bytesToHex(new Uint8Array(derivedBits));
}

export async function verifyAdminPassword(
  password: string,
  config: AdminAccessConfigDoc
): Promise<boolean> {
  if (!password || !config.salt || !config.passwordHash) return false;
  const candidateHash = await derivePasswordHashHex(
    password,
    config.salt,
    config.iterations
  );
  return constantTimeEqual(candidateHash, config.passwordHash);
}

export function isVerifiedOwnerSession(): boolean {
  const user = auth?.currentUser ?? null;
  return Boolean(
    user &&
      user.emailVerified === true &&
      user.email?.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase()
  );
}

export async function fetchAdminAccessConfig(): Promise<AdminAccessConfigDoc | null> {
  if (!db) {
    throw new Error(firebaseInitError ?? 'Configuração do Firebase ausente.');
  }
  const ref = doc(db, ADMIN_ACCESS_COLLECTION, ADMIN_ACCESS_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    if (
      typeof data?.username !== 'string' ||
      typeof data?.passwordHash !== 'string' ||
      typeof data?.salt !== 'string' ||
      typeof data?.iterations !== 'number' ||
      typeof data?.mustChangePassword !== 'boolean'
    ) {
      return null;
    }
    return {
      username: data.username,
      passwordHash: data.passwordHash,
      salt: data.salt,
      iterations: data.iterations,
      mustChangePassword: data.mustChangePassword,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, ADMIN_ACCESS_PATH);
  }
}

export async function initializeAdminAccessConfig(
  password: string,
  mustChangePassword: boolean = false
): Promise<AdminAccessConfigDoc> {
  if (!db || !auth) {
    throw new Error(firebaseInitError ?? 'Configuração do Firebase ausente.');
  }
  const user = auth.currentUser;
  if (!user || !isVerifiedOwnerSession()) {
    throw new Error('Sessão Google do administrador não autenticada ou não autorizada.');
  }

  const salt = generateSaltHex();
  const passwordHash = await derivePasswordHashHex(password, salt, PBKDF2_ITERATIONS);

  const payload = {
    username: ADMIN_USERNAME,
    passwordHash,
    salt,
    iterations: PBKDF2_ITERATIONS,
    mustChangePassword,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
  };

  try {
    await setDoc(doc(db, ADMIN_ACCESS_COLLECTION, ADMIN_ACCESS_DOC_ID), payload);
    return {
      username: ADMIN_USERNAME,
      passwordHash,
      salt,
      iterations: PBKDF2_ITERATIONS,
      mustChangePassword,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ADMIN_ACCESS_PATH);
  }
}

export async function updateAdminPassword(newPassword: string): Promise<AdminAccessConfigDoc> {
  if (!db || !auth) {
    throw new Error(firebaseInitError ?? 'Configuração do Firebase ausente.');
  }
  const user = auth.currentUser;
  if (!user || !isVerifiedOwnerSession()) {
    throw new Error('Sessão Google do administrador não autenticada ou não autorizada.');
  }

  const salt = generateSaltHex();
  const passwordHash = await derivePasswordHashHex(newPassword, salt, PBKDF2_ITERATIONS);

  try {
    await updateDoc(doc(db, ADMIN_ACCESS_COLLECTION, ADMIN_ACCESS_DOC_ID), {
      passwordHash,
      salt,
      iterations: PBKDF2_ITERATIONS,
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    return {
      username: ADMIN_USERNAME,
      passwordHash,
      salt,
      iterations: PBKDF2_ITERATIONS,
      mustChangePassword: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, ADMIN_ACCESS_PATH);
  }
}
