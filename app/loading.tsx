import { IoReloadOutline } from "react-icons/io5";

const loading = () => {
	return (
		<div className="flex items-center justify-center min-h-dvh">
			<IoReloadOutline className="animate-spin w-8 h-8 text-primary/30" />
		</div>
	);
};

export default loading;
