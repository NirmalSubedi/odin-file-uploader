import express from "express";
import passport from "passport";
import { PORT } from "./config.js";
import {
  get__signin,
  get__signout,
  get__signup,
  post__signin,
  post__signup,
} from "./controllers/auth_controller.js";
import {
  bad_request_handler,
  forbidden_handler,
  missing_resource_response,
  multer_handler,
  not_found_handler,
  server_error_handler,
  unauthorized_handler,
} from "./controllers/error_controller.js";
import {
  get__file,
  post__file_download,
  post__file_download_share,
  post__file_upload,
} from "./controllers/files_controller.js";
import {
  get__folder,
  get__folder_new_share,
  get__folder_share,
  get__folder_update,
  get__folders,
  post__folder_delete,
  post__folder_insert,
  post__folder_new_share,
  post__folder_update,
} from "./controllers/folders_controller.js";
import {
  express_session_setup,
  request_logger,
  views_value_assigner,
} from "./controllers/global_controller.js";
import { get__index } from "./controllers/index_controller.js";

const app = express();
app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
app.use(express_session_setup(app));
app.use(views_value_assigner);
app.use(passport.session());
app.use(request_logger);

app.route("/").get(get__index);

app.route("/signup").get(get__signup).post(post__signup);
app.route("/signin").get(get__signin).post(post__signin);
app.route("/signout").get(get__signout);

app.route("/folders").get(get__folders);
app.route("/folders/:folder_id").get(get__folder);
app.route("/folders/insert").post(post__folder_insert);
app.route("/folders/delete").post(post__folder_delete);
app
  .route("/folders/update/:folder_id")
  .get(get__folder_update)
  .post(post__folder_update);
app
  .route("/folders/new/share/:folder_id")
  .get(get__folder_new_share)
  .post(post__folder_new_share);
app.route("/folders/share/:folder_share_id").get(get__folder_share);

app.route("/files/:file_id").get(get__file);
app.route("/files/upload").post(post__file_upload);
app.route("/files/download").post(post__file_download);
app.route("/files/download/share").post(post__file_download_share);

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
