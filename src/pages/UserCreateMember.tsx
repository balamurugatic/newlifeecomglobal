import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import EpinCreateUserForm from "@/components/EpinCreateUserForm";

const UserCreateMember = () => (
  <UserDashboardLayout>
    <EpinCreateUserForm source="user" />
  </UserDashboardLayout>
);

export default UserCreateMember;
