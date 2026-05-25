import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";

const AdminPage = async () => {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/");
  }

  redirect("/?section=admin");
};

export default AdminPage;
