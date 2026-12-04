import { PrismaSessionStore } from "@quixo3/prisma-session-store";
import bcrypt from "bcrypt";
import { v2 as cloudinary } from "cloudinary";
import express from "express";
import express_session from "express-session";
import { body, matchedData, validationResult } from "express-validator";
import multer, { memoryStorage } from "multer";
import passport from "passport";
import { Strategy as LocalsStrategy } from "passport-local";
import {
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
  CLOUDINARY_CLOUD_NAME,
  FILE_SIZE_MAX_LIMIT,
  PORT,
  SALT_LENGTH,
  SESSION_COOKIE_MAX_AGE,
  SESSION_PRUNE_INTERVAL,
  SESSION_SECRET,
} from "./config.js";
import {
  check_auth,
  get__signin,
  get__signout,
  get__signup,
  post__signin,
  post__signup,
} from "./controllers/auth_controller.js";
import {
  bad_request_handler,
  correct_values_for,
  forbidden_handler,
  missing_resource_response,
  multer_handler,
  not_found_handler,
  server_error_handler,
  unauthorized_handler,
} from "./controllers/error_controller.js";
import { post__file_upload } from "./controllers/files_controller.js";
import {
  get__folder,
  get__folder_update,
  get__folders,
  post__folder_delete,
  post__folder_insert,
  post__folder_update,
} from "./controllers/folders_controller.js";
import { setup_express_session } from "./controllers/global_controller.js";
import {
  check_folder_share,
  check_signin,
  check_signup,
} from "./controllers/validate_controller.js";
import { prisma } from "./db/prisma.js";
import * as db from "./db/queries.js";
import { ForbiddenError } from "./errors/ForbiddenError.js";
import { NotFoundError } from "./errors/NotFoundError.js";
import { UnauthorizedError } from "./errors/UnauthorizedError.js";

const app = express();
app.set("view engine", "ejs");

app.use(setup_express_session(app));
app.use(passport.session());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  res.locals.user = req.user;
  res.locals.session = req.session;
  res.locals.page = {};
  next();
});

app.route("/").get((req, res) => {
  res.render("home");
});

app.route("/signup").get(get__signup).post(post__signup);
app.route("/signin").get(get__signin).post(post__signin);
app.route("/signout").get(get__signout);

app.route("/folders").get(get__folders);
app.route("/folders/insert").post(post__folder_insert);
app.route("/folders/:folder_id").get(get__folder);
app.route("/folders/delete/:folder_id").post(post__folder_delete);
app
  .route("/folders/update/:folder_id")
  .get(get__folder_update)
  .post(post__folder_update);

app.route("/files/upload").post(post__file_upload);

app
  .route("/folders/share/:folder_id")
  .all(check_auth())
  .all(async (req, res, next) => {
    const { folder_id } = req.params;
    const folder = await db.select_folder({ folder_id });
    res.locals.folder = folder;
    next();
  })
  .get(async (req, res, next) => {
    const { folder } = res.locals;
    if (!folder) return next(new NotFoundError("Folder not found."));

    const is_folder_owner = folder.user_email === req.user.email;
    if (!is_folder_owner)
      return next(
        new ForbiddenError("You do not have access to share this folder."),
      );

    res.render("folder_share");
  })
  .post(check_folder_share, correct_values_for("folder_share"), (req, res) => {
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
        return next(new NotFoundError("Folder not found."));
      }
      next(error);
    }
  });

app.route("/files/:file_id").get(check_auth(), async (req, res, next) => {
  const file = await db.select_file({
    file_id: req.params.file_id,
    user_email: req.user.email,
  });
  if (!file) return next(new NotFoundError("File not found."));
  res.locals.file = file;
  res.render("file");
});

app.route("/download/:file_id").get(check_auth(), async (req, res, next) => {
  const file = await db.select_file({
    file_id: req.params.file_id,
    user_email: req.user.email,
  });
  if (!file) return next(new NotFoundError("File not found."));

  res.setHeader("content-disposition", `attachment; filename=${file.name}`);
  res.send(file.url);
});

app.route("/download/share/:file_id").get(async (req, res, next) => {
  const file = await db.select_file({ file_id: req.params.file_id });
  if (!file) return next(new NotFoundError("File not found."));

  res.setHeader("content-disposition", `attachment; filename=${file.name}`);
  res.send(file.url);
});

app.route("/share/:folder_share_id").get(async (req, res, next) => {
  const { folder_share_id } = req.params;
  const folder = await db.select_folder_share({ folder_share_id });

  if (!folder) return next(new NotFoundError("Folder not found."));

  res.locals.folder = folder;
  res.locals.page.is_shared = true;
  res.render("folder");
});

app.use(missing_resource_response);

app.use(not_found_handler);
app.use(bad_request_handler);
app.use(multer_handler);
app.use(unauthorized_handler);
app.use(forbidden_handler);
app.use(server_error_handler);

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`App listening on port ${PORT}`);
});
