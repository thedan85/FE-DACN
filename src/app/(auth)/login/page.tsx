import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { AuthenticatedRedirect } from "@/components/auth/authenticated-redirect";
import { LoginForm } from "@/features/auth/storefront/components/login-form";

export const metadata: Metadata = {
	title: "Sign In",
};

export default async function LoginPage(props: PageProps<"/login">) {
	const params = await props.searchParams;
	const returnTo = typeof params.next === "string" ? params.next : undefined;

	return (
		<AuthenticatedRedirect returnTo={returnTo}>
			<AuthLayout
				eyebrow="AQUARIUM STORE"
				headline="Modern care for living water."
				description="A calm, focused entry point for your aquascaping and livestock workflow."
			>
				<LoginForm returnTo={returnTo} />
			</AuthLayout>
		</AuthenticatedRedirect>
	);
}
