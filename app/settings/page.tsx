import type { Metadata } from "next";
import ClientSettingsPage from "./ClientSettingsPage";

export const metadata: Metadata = {
  title: "設定",
};

const SettingsPage = () => {
  return <ClientSettingsPage />;
};

export default SettingsPage;
