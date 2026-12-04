import { matchedData } from "express-validator";
import { FILE_SIZE_MAX_LIMIT } from "../config.js";
import * as db from "../db/queries.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { check_auth } from "./auth_controller.js";
import { correct_values_for } from "./error_controller.js";
import { check_folder_new_share } from "./validate_controller.js";

export const get__folders = [
  check_auth(),
  async (req, res) => {
    const { email } = req.user;
    res.locals.folders = await db.select_user_folders({ email });
    res.render("folders");
  },
];

export const post__folder_insert = [
  check_auth(),
  async (req, res) => {
    const { email: user_email } = req.user;
    const { name } = req.body;

    if (name?.trim()?.length > 0) await db.insert_folder({ name, user_email });

    res.redirect("/folders");
  },
];

export const get__folder = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.params;
    const folder = await db.select_folder({ folder_id });
    if (!folder)
      return next(
        new NotFoundError("The folder you are looking for could not be found."),
      );

    const is_folder_owner = folder.user_email === req.user.email;
    if (!is_folder_owner)
      return next(
        new ForbiddenError("You do not have access to view this folder."),
      );

    Object.assign(res.locals, { folder }, { FILE_SIZE_MAX_LIMIT });
    res.render("folder");
    if (req.session?.is_folder_delete_fail)
      delete req.session.is_folder_delete_fail;
  },
];

export const get__folder_update = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.params;
    const folder = await db.select_folder({ folder_id });
    if (!folder)
      return next(
        new NotFoundError(
          "The folder you are looking to update could not be found.",
        ),
      );

    const is_folder_owner = folder.user_email === req.user.email;
    if (!is_folder_owner)
      return next(
        new ForbiddenError("You do not have access to update this folder."),
      );

    res.locals.folder = folder;
    res.render("folder_update");
  },
];

export const post__folder_update = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.params;
    const { name } = req.body;
    try {
      if (name?.trim()?.length > 0) {
        await db.update_folder({
          folder_id,
          name,
          user_email: req.user.email,
        });
      }
      res.redirect(`/folders/${folder_id}`);
    } catch (error) {
      if (
        error.message.includes(
          "An operation failed because it depends on one or more records that were required but not found. No record was found for an update.",
        )
      ) {
        return next(
          new NotFoundError("The folder you are updating could not be found."),
        );
      }
      next(error);
    }
  },
];

export const post__folder_delete = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.body;
    try {
      await db.delete_folder({
        folder_id,
        user_email: req.user.email,
      });
      res.redirect("/folders");
    } catch (error) {
      if (
        error.message.includes(
          "An operation failed because it depends on one or more records that were required but not found. No record was found for a delete.",
        )
      ) {
        return next(
          new NotFoundError("The folder you are deleting could not be found."),
        );
      } else if (
        error.message.includes(
          "Foreign key constraint violated on the constraint: `files_folder_id_fkey`",
        )
      ) {
        req.session.is_folder_delete_fail = true;
        return res.redirect(`/folders/${folder_id}`);
      }
      next(error);
    }
  },
];

export const get__folder_new_share = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.params;
    const folder = await db.select_folder({ folder_id });
    if (!folder)
      return next(
        new NotFoundError(
          "The folder you are looking to share could not be found.",
        ),
      );

    const is_folder_owner = folder.user_email === req.user.email;
    if (!is_folder_owner)
      return next(
        new ForbiddenError("You do not have access to share this folder."),
      );

    res.locals.folder = folder;
    res.render("folder_new_share");
  },
];

export const post__folder_new_share = [
  check_auth(),
  async (req, res, next) => {
    const { folder_id } = req.params;
    res.locals.folder = await db.select_folder({ folder_id });
    next();
  },
  check_folder_new_share,
  correct_values_for("folder_new_share"),
  (req, res) => {
    const { folder_id } = req.params;
    const { expires_at } = matchedData(req);
    try {
      db.insert_folder_share({
        folder_id,
        user_email: req.user.email,
        expires_at,
      });
      res.redirect(`/folders/${folder_id}`);
    } catch (error) {
      if (
        error.message.includes(
          "An operation failed because it depends on one or more records that were required but not found. No 'folders' record was found for a nested update on one-to-many relation 'foldersTousers'.",
        )
      ) {
        return next(
          new NotFoundError("The folder you are sharing could not be found."),
        );
      }
      next(error);
    }
  },
];

export const get__folder_share = [
  async (req, res, next) => {
    const { folder_share_id } = req.params;
    const folder = await db.select_folder_share({ folder_share_id });

    if (!folder)
      return next(
        new NotFoundError(
          "The shared folder you are looking for could not be found.",
        ),
      );

    res.locals.folder = folder;
    res.locals.page.is_shared = true;
    res.render("folder");
  },
];
