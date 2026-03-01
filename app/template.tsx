"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

const Template = ({ children }: { children: React.ReactNode }) => {
	const pathname = usePathname();

	return (
		<motion.div
			key={pathname}
			initial={{ opacity: 0, y: 20 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ ease: "easeInOut", duration: 0.4 }}
		>
			{children}
		</motion.div>
	);
};

export default Template;
