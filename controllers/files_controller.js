import { v2 as cloudinary } from "cloudinary";
import multer, { memoryStorage } from "multer";
import {
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
  CLOUDINARY_CLOUD_NAME,
  FILE_SIZE_MAX_LIMIT,
} from "../config.js";
import * as db from "../db/queries.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { check_auth } from "./auth_controller.js";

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

export const post__file_upload = [
  check_auth(),
  async (req, res, next) => {
    req.upload_time_start = performance.now();
    upload.single("file")(req, res, next);
  },
  async (req, res, next) => {
    const { folder_id } = req.body;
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
        return next(
          new NotFoundError(
            "Folder you are uploading into could not be found.",
          ),
        );
      }
      next(error);
    }
  },
];

export const get__file = [
  check_auth(),
  async (req, res, next) => {
    const file = await db.select_file({
      file_id: req.params.file_id,
      user_email: req.user.email,
    });
    if (!file)
      return next(
        new NotFoundError("The file you are looking for could not be found."),
      );
    res.locals.file = file;
    res.render("file");
  },
];

export const post__file_download = [
  check_auth(),
  async (req, res, next) => {
    const file = await db.select_file({
      file_id: req.body.file_id,
      user_email: req.user.email,
    });
    if (!file)
      return next(
        new NotFoundError(
          "The file you are trying to download could not be found.",
        ),
      );

    res.setHeader("content-disposition", `attachment; filename=${file.name}`);
    res.send(file.url);
  },
];

export const post__file_download_share = [
  async (req, res, next) => {
    const file = await db.select_file({ file_id: req.body.file_id });
    if (!file)
      return next(
        new NotFoundError(
          "The shared file you are trying to download could not be found.",
        ),
      );

    res.setHeader("content-disposition", `attachment; filename=${file.name}`);
    res.send(file.url);
  },
];
