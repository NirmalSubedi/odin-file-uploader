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
  bad_request_handler,
  correct_values_for,
  forbidden_handler,
  missing_resource_response,
  multer_handler,
  not_found_handler,
  server_error_handler,
  unauthorized_handler,
} from "./controllers/error_controller.js";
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

const customFields = {
  usernameField: "email",
};

passport.use(
  new LocalsStrategy(customFields, async (email, password, done) => {
    try {
      const user = await db.select_user({ email });
      if (!user)
        return done(null, false, {
          path: "email",
          msg: "No user exists with that email.",
        });

      const match = await bcrypt.compare(password, user.password);
      if (!match)
        return done(null, false, {
          path: "password",
          msg: "Incorrect password.",
        });

      return done(null, user);
    } catch (error) {
      done(error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

const app = express();
const check_auth = (config) => (req, res, next) => {
  if (req.isAuthenticated()) next();
  else if (config?.on_fail) config.on_fail(req, res, next);
  else
    next(
      new UnauthorizedError(
        `You need to sign in to ${req.method.toLowerCase()} ${req.originalUrl}.`,
      ),
    );
};

app.set("view engine", "ejs");

app.use(
  express_session({
    cookie: {
      maxAge: SESSION_COOKIE_MAX_AGE,
    },
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: new PrismaSessionStore(prisma, {
      checkPeriod: SESSION_PRUNE_INTERVAL,
      dbRecordIdIsSessionId: true,
      sessionModelName: "user_sessions",
    }),
  }),
);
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

app
  .route("/signup")
  .get((req, res) => {
    res.render("signup");
  })
  .post(
    check_signup,
    body("email").custom(async (_, { req }) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return true;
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
    }),
    correct_values_for("signup"),
    async (req, res, next) => {
      try {
        req.login(req.user, (error) => {
          if (error) return next(error);
          res.redirect("/folders");
        });
      } catch (error) {
        next(error);
      }
    },
  );

app
  .route("/signin")
  .get((req, res) => {
    if (req.session?.locals_values) {
      res.locals.values = req.session.locals_values;
      delete req.session.locals_values;
    }
    res.render("signin");
    if (req.session?.auth_fail_info) delete req.session.auth_fail_info;
  })
  .post(check_signin, correct_values_for("signin"), (req, res, next) => {
    passport.authenticate("local", (error, user, info) => {
      if (error) return next(error);
      if (!user) {
        if (info) req.session.auth_fail_info = info;
        req.session.locals_values = matchedData(req, { onlyValidData: false });
        return res.redirect("/signin");
      }
      req.login(user, (error) => {
        if (error) return next(error);
        res.redirect("/folders");
      });
    })(req, res, next);
  });

app.route("/signout").get((req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    res.redirect("/");
  });
});

app.route("/folders").get(check_auth(), async (req, res) => {
  const { email } = req.user;
  res.locals.folders = await db.select_user_folders({ email });
  res.render("folders");
});

app.route("/folders/insert").post(check_auth(), async (req, res) => {
  const { email: user_email } = req.user;
  const { name } = req.body;

  if (name?.trim()?.length > 0) await db.insert_folder({ name, user_email });

  res.redirect("/folders");
});

app.route("/folders/:folder_id").get(check_auth(), async (req, res, next) => {
  const { folder_id } = req.params;
  const folder = await db.select_folder({ folder_id });
  if (!folder) return next(new NotFoundError("Folder not found."));

  const is_folder_owner = folder.user_email === req.user.email;
  if (!is_folder_owner)
    return next(
      new ForbiddenError("You do not have access to view this folder."),
    );

  Object.assign(res.locals, { folder }, { FILE_SIZE_MAX_LIMIT });
  res.render("folder");
  if (req.session?.is_folder_delete_fail)
    delete req.session.is_folder_delete_fail;
});

app
  .route("/folders/update/:folder_id")
  .all(check_auth())
  .get(async (req, res, next) => {
    const { folder_id } = req.params;
    const folder = await db.select_folder({ folder_id });
    if (!folder) return next(new NotFoundError("Folder not found."));

    const is_folder_owner = folder.user_email === req.user.email;
    if (!is_folder_owner)
      return next(
        new ForbiddenError("You do not have access to update this folder."),
      );

    res.locals.folder = folder;
    res.render("folder_update");
  })
  .post(check_auth(), async (req, res, next) => {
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
        return next(new NotFoundError("Folder not found."));
      }
      next(error);
    }
  });

app
  .route("/folders/delete/:folder_id")
  .post(check_auth(), async (req, res, next) => {
    const { folder_id } = req.params;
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
        return next(new NotFoundError("Folder not found."));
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
  });

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
});

const upload_file_to_cloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(options, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      })
      .end(buffer);
  });
};

const destroy_file_from_cloudinary = async (upload_response) => {
  let { resource_type, format, public_id } = upload_response;
  if (resource_type === "raw") public_id += `.${format}`;

  return await cloudinary.uploader.destroy(public_id, {
    resource_type,
    invalidate: true,
  });
};

const upload = multer({
  storage: memoryStorage(),
  limits: { fileSize: FILE_SIZE_MAX_LIMIT },
});

app.route("/folders/:folder_id/upload").post(
  check_auth(),
  async (req, res, next) => {
    req.folder_id = req.params.folder_id;
    req.upload_time_start = performance.now();
    upload.single("file")(req, res, next);
  },
  async (req, res, next) => {
    const { folder_id } = req;
    if (!req.file) return res.redirect(`/folders/${folder_id}`);

    const { email } = req.user;
    const { size, originalname, buffer } = req.file;
    let upload_time;
    let upload_response;

    try {
      upload_response = await upload_file_to_cloudinary(buffer, {
        resource_type: "auto",
        public_id_prefix: `${folder_id}`,
      });
      upload_time = performance.now() - req.upload_time_start;

      await db.insert_file({
        email,
        upload_time,
        size,
        folder_id,
        name: originalname,
        url: upload_response.secure_url,
      });
      res.redirect(`/folders/${folder_id}`);
    } catch (error) {
      await destroy_file_from_cloudinary(upload_response);
      if (
        error.message.includes(
          "An operation failed because it depends on one or more records that were required but not found. No 'folders' record was found for a nested update on one-to-many relation 'foldersTousers'.",
        )
      ) {
        return next(new NotFoundError("Folder not found."));
      }
      next(error);
    }
  },
);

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
