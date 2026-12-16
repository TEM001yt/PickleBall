/**
 * Phone number validation and normalization utilities for Indian mobile numbers.
 * Accepts 10-digit numbers, optionally with +91 prefix, spaces, or hyphens.
 * Normalizes to 10-digit string.
 */

const INDIAN_MOBILE_REGEX = /^(\+91[\s-]?)?[6-9]\d{9}$/;

/**
 * Normalizes a phone number to 10-digit format.
 * @param {string} phone - Raw phone input
 * @returns {string} - Normalized 10-digit phone number, or empty string if invalid
 */
function normalizePhone(phone) {
  if (!phone || typeof phone !== "string") return "";

  // Remove all non-digits
  const digits = phone.replace(/\D/g, "");

  // If it starts with 91 and is 12 digits, remove the 91 prefix
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }

  // If it's already 10 digits starting with 6-9, return as is
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return digits;
  }

  return "";
}

/**
 * Validates if a phone number is a valid Indian mobile number.
 * @param {string} phone - Raw phone input
 * @returns {boolean} - True if valid
 */
function isValidIndianMobile(phone) {
  const normalized = normalizePhone(phone);
  return normalized.length === 10 && /^[6-9]\d{9}$/.test(normalized);
}

/**
 * Validates phone number and throws error if invalid.
 * @param {string} phone - Raw phone input
 * @param {string} fieldName - Name of the field for error message
 * @returns {string} - Normalized phone number
 * @throws {Error} - If phone is invalid
 */
function validatePhone(phone, fieldName = "Phone number") {
  if (!phone || typeof phone !== "string" || !phone.trim()) {
    throw new Error(`${fieldName} is required`);
  }

  const normalized = normalizePhone(phone);
  if (!normalized) {
    throw new Error(`${fieldName} must be a valid 10-digit Indian mobile number (e.g., 9876543210)`);
  }

  return normalized;
}

/**
 * Validates optional phone number (returns empty string if not provided).
 * @param {string} phone - Raw phone input
 * @param {string} fieldName - Name of the field for error message
 * @returns {string} - Normalized phone number or empty string
 */
function validateOptionalPhone(phone, fieldName = "Phone number") {
  if (!phone || typeof phone !== "string" || !phone.trim()) {
    return "";
  }

  const normalized = normalizePhone(phone);
  if (!normalized) {
    throw new Error(`${fieldName} must be a valid 10-digit Indian mobile number (e.g., 9876543210)`);
  }

  return normalized;
}

module.exports = {
  normalizePhone,
  isValidIndianMobile,
  validatePhone,
  validateOptionalPhone
};