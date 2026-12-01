-- DropForeignKey
ALTER TABLE "folder_shares" DROP CONSTRAINT "folder_shares_folder_id_fkey";

-- AddForeignKey
ALTER TABLE "folder_shares" ADD CONSTRAINT "folder_shares_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
