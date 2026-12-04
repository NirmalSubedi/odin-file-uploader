import { matchedData, validationResult } from "express-validator";
import multer from "multer";
import {
  BAD_REQUEST,
  FORBIDDEN,
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  UNAUTHORIZED,
} from "../config.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import { NotFoundError } from "../errors/NotFoundError.js";

export const correct_values_for = (page) => (req, res, next) => {
  try {
    validationResult(req).throw();
    next();
  } catch (error) {
    next(new BadRequestError("Client validation error(s).", page));
  }
};

export const bad_request_handler = (error, req, res, next) => {
  if (error.status_code !== BAD_REQUEST) return next(error);
  res.locals.errors = validationResult(req);
  res.locals.values = matchedData(req, { onlyValidData: false });
  res.status(BAD_REQUEST).render(error.page);
};

export const missing_resource_response = (req, res, next) => {
  next(new NotFoundError("The page you are looking for could not be found."));
};

export const not_found_handler = (error, req, res, next) => {
  if (error.status_code !== NOT_FOUND) return next(error);
  res.locals.title = "Page not found";
  res.locals.error = error;
  res.status(NOT_FOUND).render("http_error");
};

export const unauthorized_handler = (error, req, res, next) => {
  if (error.status_code !== UNAUTHORIZED) return next(error);
  res.locals.title = "Unauthorized";
  res.locals.error = error;
  res.status(UNAUTHORIZED).render("http_error");
};

export const multer_handler = (error, req, res, next) => {
  if (!(error instanceof multer.MulterError)) return next(error);
  res.redirect(`/folders/${req.body.folder_id}`);
};

export const forbidden_handler = (error, req, res, next) => {
  if (error.status_code !== FORBIDDEN) return next(error);
  res.locals.title = "Forbidden";
  res.locals.error = error;
  res.status(FORBIDDEN).render("http_error");
};

export const server_error_handler = (error, req, res, next) => {
  console.error(error);
  res
    .status(error.status_code || INTERNAL_SERVER_ERROR)
    .send("Something is wrong with the server. Try again later.");
};
