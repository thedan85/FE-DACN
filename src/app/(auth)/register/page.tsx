import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { RegisterForm } from "@/features/auth/storefront/components/register-form";

export const metadata: Metadata = {
	title: "Create Account",
};

export default async function RegisterPage(props: PageProps<"/register">) {
	const params = await props.searchParams;
	const returnTo = typeof params.next === "string" ? params.next : undefined;

	return (
		<AuthLayout
			eyebrow="AQUARIUM STORE"
			headline="Start your aquarium journey."
			description="Create an account to explore aquascaping supplies, livestock, and everyday care."
		>
			<RegisterForm returnTo={returnTo} />
		</AuthLayout>
	);
}
