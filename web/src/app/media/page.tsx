import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";

const MediaPage = async () => {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  redirect("/?section=media");
};

export default MediaPage;
