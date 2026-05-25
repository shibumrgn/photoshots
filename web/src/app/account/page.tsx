import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";

const AccountPage = async () => {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  redirect("/?section=account");
};

export default AccountPage;
