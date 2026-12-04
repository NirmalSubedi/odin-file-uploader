import { prisma } from "./prisma.js";

export const insert_user = async (user) => {
  const { email, password } = user;
  const result = await prisma.users.create({
    data: { email, password },
  });
  return result;
};

export const select_user = async (user_to_find) => {
  const { email } = user_to_find;
  const user = await prisma.users.findFirst({
    where: { email },
  });
  return user;
};

export const insert_folder = async (folder) => {
  const { name, user_email } = folder;
  const result = await prisma.folders.create({
    data: { name, user_email },
  });
  return result;
};

export const select_folder = async (folder) => {
  const folder_id = Number(folder.folder_id ?? null);
  const result = await prisma.folders.findFirst({
    where: { id: folder_id },
    include: { files: true, shares: { orderBy: { expires_at: "asc" } } },
  });
  return result;
};

export const select_user_folders = async (user) => {
  const { email } = user;
  const { folders } = await prisma.users.findFirst({
    where: { email },
    include: { folders: true },
  });
  return folders;
};

export const select_folder_share = async (folder_share) => {
  const { folder_share_id: id } = folder_share;
  const result = await prisma.folders.findFirst({
    include: {
      shares: {
        where: { id, expires_at: { gt: new Date() } },
      },
    },
    include: { files: true },
  });
  return result;
};

export const insert_folder_share = async (folder_share) => {
  const folder_id = Number(folder_share.folder_id);
  let { user_email, expires_at } = folder_share;
  expires_at = `${expires_at}T00:00:00Z`;
  const result = await prisma.users.update({
    where: { email: user_email },
    data: {
      folders: {
        update: {
          where: { id: folder_id },
          data: { shares: { create: { expires_at } } },
        },
      },
    },
  });
  return result;
};

export const update_folder = async (folder) => {
  const folder_id = Number(folder.folder_id);
  const { name, user_email } = folder;
  const result = await prisma.folders.update({
    where: { id: folder_id, user_email },
    data: { name },
  });
  return result;
};

export const delete_folder = async (folder) => {
  const folder_id = Number(folder.folder_id ?? null);
  const { user_email } = folder;
  const result = await prisma.folders.delete({
    where: { id: folder_id, user_email },
  });
  return result;
};

export const insert_file = async (file) => {
  const folder_id = Number(file.folder_id);
  const { name, size, upload_time, email, url } = file;
  const result = await prisma.users.update({
    where: { email },
    data: {
      folders: {
        update: {
          where: { id: folder_id },
          data: {
            files: { create: { name, size, upload_time, url } },
          },
        },
      },
    },
  });
  return result;
};

export const select_file = async (file) => {
  const file_id = Number(file.file_id ?? null); // Number(null) gets coerced into 0, this done to avoid prisma error when passing in id as undefined, since it is coerced to NaN and raises the error: 'Argument `id` is missing.'
  const { user_email: email } = file;

  let result = await prisma.users.findFirst({
    select: {
      folders: {
        select: {
          files: {
            where: { id: file_id },
          },
        },
      },
    },
    where: { ...(email ? { email } : {}) },
  });

  // Unwrapping
  if (result) {
    const { folders } = result;
    const { files } = folders[0];
    result = files[0];
  }

  return result;
};
