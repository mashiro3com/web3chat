import type { Metadata } from "next";
import ClientBlockedPage from "./ClientBlockedPage";

export const metadata: Metadata = {
  title: "ブロックリスト | Web3Chat",
};

const BlockedPage = () => {
  return <ClientBlockedPage />;
};

export default BlockedPage;
