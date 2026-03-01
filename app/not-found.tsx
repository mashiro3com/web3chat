import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { IoHelpCircleOutline, IoHomeOutline } from "react-icons/io5";

const NotFound = () => {
  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex flex-col items-center gap-4 pb-2 pt-10">
          <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center">
            <IoHelpCircleOutline className="h-12 w-12 text-muted-foreground" />
          </div>
          <div className="text-center">
            <CardTitle className="text-2xl font-bold text-foreground">
              ページが見つかりません
            </CardTitle>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 text-center">
          <p className="text-sm text-muted-foreground leading-relaxed px-4">
            お探しのページは削除されたか、URLが間違っている可能性があります。
          </p>
        </CardContent>

        <CardFooter className="p-8">
          <Button asChild className="w-full h-11 group transition-all">
            <Link href="/" className="flex items-center justify-center w-full">
              <IoHomeOutline className="mr-3 h-5 w-5 opacity-80 group-hover:scale-110 transition-transform" />
              トップへ戻る
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};

export default NotFound;
