import bcrypt from "bcrypt";
import { body, matchedData, validationResult } from "express-validator";
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_LOWER_CASE,
  PASSWORD_MIN_NUMBERS,
  PASSWORD_MIN_SYMBOLS,
  PASSWORD_MIN_UPPER_CASE,
  SALT_LENGTH,
} from "../config.js";
import * as db from "../db/queries.js";

const empty_error = "must be filled.";

const get_email_field_chain = () =>
  body("email")
    .trim()
    .notEmpty()
    .withMessage(`Email ${empty_error}`)
    .isLength({ max: EMAIL_MAX_LENGTH })
    .withMessage(`Email must not exceed ${EMAIL_MAX_LENGTH} characters.`)
    .isEmail()
    .withMessage(
      "Email must be formatted correctly (e.g., johndoe@example.com).",
    );

const get_password_field_chain = () =>
  body("password")
    .trim()
    .notEmpty()
    .withMessage(`Password ${empty_error}`)
    .isLength({ max: PASSWORD_MAX_LENGTH })
    .withMessage(`Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`)
    .isStrongPassword({
      minLength: PASSWORD_MIN_LENGTH,
      minLowerCase: PASSWORD_MIN_LOWER_CASE,
      minUppercase: PASSWORD_MIN_UPPER_CASE,
      minNumbers: PASSWORD_MIN_NUMBERS,
      minSymbols: PASSWORD_MIN_SYMBOLS,
    })
    .withMessage(
      `Password must at least be ${PASSWORD_MIN_LENGTH} characters long with ${PASSWORD_MIN_UPPER_CASE} uppercase character, ${PASSWORD_MIN_LOWER_CASE} lowercase character, ${PASSWORD_MIN_NUMBERS} number, and ${PASSWORD_MIN_SYMBOLS} symbol.`,
    );

export const check_signup = [
  get_email_field_chain(),
  get_password_field_chain(),
  body("confirm_password")
    .trim()
    .notEmpty()
    .withMessage(`Confirm password ${empty_error}`)
    .custom(
      (confirm_password, { req }) => req.body.password === confirm_password,
    )
    .withMessage("Confirm password must match password."),
];

export const check_signup_email_collision = body("email").custom(
  async (_, { req }) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return true; // Skip since below will fail anyway and save time by avoiding db query & hash steps
    try {
      const new_user = matchedData(req);
      new_user.password = await bcrypt.hash(new_user.password, SALT_LENGTH);
      req.user = await db.insert_user(new_user);
    } catch (error) {
      if (
        error.message.includes(
          "Unique constraint failed on the constraint: `users_pkey`",
        )
      ) {
        error.message = "Email is already in use.";
      }
      throw error;
    }
    return true;
  },
);

export const check_signin = [
  get_email_field_chain(),
  get_password_field_chain(),
];

export const check_folder_new_share = [
  body("expires_at")
    .notEmpty()
    .withMessage(`Expiration date ${empty_error}`)
    .isDate()
    .withMessage(
      "Expiration date must be formatted correctly (e.g., yyyy/mm/dd).",
    )
    .isAfter({ comparisonDate: new Date().toDateString() })
    .withMessage("Expiration date must be after the current date."),
];
