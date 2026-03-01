import type { Metadata } from "next";
import ClientChatsPage from "./ClientChatsPage";

export const metadata: Metadata = {
  title: "メッセージ",
};

const ChatsPage = () => {
  return <ClientChatsPage />;
};

export default ChatsPage;
