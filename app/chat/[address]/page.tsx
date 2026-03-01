import type { Metadata } from "next";
import ClientChatPage from "./ClientChatPage";

export const metadata: Metadata = {
  title: "チャット",
};

const ChatPage = () => {
  return <ClientChatPage />;
};

export default ChatPage;
