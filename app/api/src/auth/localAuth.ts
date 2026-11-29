import {
	createHash,
	randomBytes,
	scrypt as scryptCallback,
	timingSafeEqual,
} from "node:crypto";
import {
	createAuthSession,
	deleteAuthSession,
	getLocalAuthUserByEmail,
	getLocalUser,
	getUserForSession,
	insertLocalUser,
	type LocalUser,
} from "../db/duckdb";

const PASSWORD_HASH_BYTES = 64;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const DUMMY_SALT = "northstar-local-auth-dummy-salt";
const DUMMY_HASH = "0".repeat(PASSWORD_HASH_BYTES * 2);

export class LocalAccountExistsError extends Error {
	constructor() {
		super("A local account already exists.");
		this.name = "LocalAccountExistsError";
	}
}

function derivePasswordHash(password: string, salt: string): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		scryptCallback(password, salt, PASSWORD_HASH_BYTES, (error, key) => {
			if (error) {
				reject(error);
				return;
			}
			resolve(key);
		});
	});
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

export async function createLocalAccount(
	name: string,
	email: string,
	password: string,
): Promise<LocalUser> {
	if (await getLocalUser()) {
		throw new LocalAccountExistsError();
	}

	const passwordSalt = randomBytes(16).toString("hex");
	const passwordHash = (await derivePasswordHash(password, passwordSalt)).toString("hex");

	try {
		await insertLocalUser({
			name,
			email: normalizeEmail(email),
			passwordSalt,
			passwordHash,
		});
	} catch (error) {
		if (await getLocalUser()) {
			throw new LocalAccountExistsError();
		}
		throw error;
	}

	const user = await getLocalUser();
	if (!user) {
		throw new Error("Local account creation did not persist.");
	}
	return user;
}

export async function verifyLocalCredentials(
	email: string,
	password: string,
): Promise<LocalUser | null> {
	const user = await getLocalAuthUserByEmail(normalizeEmail(email));
	const salt = user?.password_salt ?? DUMMY_SALT;
	const storedHash = user?.password_hash ?? DUMMY_HASH;
	const calculatedHash = await derivePasswordHash(password, salt);
	const expectedHash = Buffer.from(storedHash, "hex");
	const passwordMatches =
		calculatedHash.length === expectedHash.length &&
		timingSafeEqual(calculatedHash, expectedHash);

	if (!user || !passwordMatches) {
		return null;
	}

	return {
		id: user.id,
		name: user.name,
		email: user.email,
	};
}

export async function createLocalSession(): Promise<{
	token: string;
	expiresAt: Date;
}> {
	const token = randomBytes(32).toString("base64url");
	const tokenHash = createHash("sha256").update(token).digest("hex");
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await createAuthSession(tokenHash, expiresAt);
	return { token, expiresAt };
}

export async function getLocalSessionUser(token: string): Promise<LocalUser | null> {
	const tokenHash = createHash("sha256").update(token).digest("hex");
	return getUserForSession(tokenHash);
}

export async function deleteLocalSession(token: string): Promise<void> {
	const tokenHash = createHash("sha256").update(token).digest("hex");
	await deleteAuthSession(tokenHash);
}
