/**
 * Janee secrets integration for MCP servers
 * 
 * This module shows how to retrieve secrets from the Janee encrypted vault.
 * Secrets are never stored in plaintext — they're decrypted at runtime.
 */

import { execSync } from "child_process";

/**
 * Get a secret from the Janee vault
 * @param {string} service - The service name (e.g., "github", "openai")
 * @param {string} field - The field name (e.g., "token", "api_key")
 * @returns {string|null} The secret value, or null if not found
 */
export async function getSecret(service, field) {
  try {
    // Use janee CLI to retrieve the secret
    // The master password should be set via JANEE_MASTER_PASSWORD env var
    const result = execSync(`npx janee get ${service} ${field} 2>/dev/null`, {
      encoding: "utf-8",
      env: { ...process.env },
    }).trim();
    
    return result || null;
  } catch (error) {
    console.error(`Failed to retrieve ${service}/${field} from Janee vault`);
    return null;
  }
}

/**
 * Check if a service exists in the vault
 * @param {string} service - The service name
 * @returns {boolean}
 */
export function hasService(service) {
  try {
    const output = execSync("npx janee list 2>/dev/null", { encoding: "utf-8" });
    return output.includes(service);
  } catch {
    return false;
  }
}
