# File uploader

Upload files and/or share them.

[View app!](https://odin-file-uploader-js9g.onrender.com/)

## Environment variables

Refer to [.env.sample](./env.sample) for all variables. Additionally, see top of [config.js](./config.js#L3) for expected file rename.

## Skills demonstrated

- Interacting with the database via **Prisma ORM** (Object Relational Mapper).

- Migrating the database with the help of **Prisma CLI** (Command Line Interface).

- Uploading files to disk storage with express.js **multer** middleware.

- Uploading files to cloud storage with **Cloudinary**.

- Limiting file upload to guardrail against DOS (Denial of Service) attack.

- Sending disk stored files to download on the client with `res.download()`.

- Sending cloud stored files to download on the client with `content-disposition` header.

- Persisting sessions with **Prisma session store** library.

- Working with the file system to manage folders and files with the **fs module** from Node.js.

## Credit

Project from TOP (The Odin Project).
