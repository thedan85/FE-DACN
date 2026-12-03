import type { Metadata } from "next";
import styles from "../info-page.module.css";

export const metadata: Metadata = {
	title: "Privacy Policy",
	description:
		"What data Aquarium Store collects, why it is used, and who processes it.",
};

export default function PrivacyPage() {
	return (
		<div className={styles.page}>
			<article
				className={`${styles.faqHero} page-container`}
				aria-labelledby="privacy-title"
			>
				<div className={styles.asideIntro}>
					<p className="eyebrow">Legal</p>
					<h1 id="privacy-title">Privacy Policy</h1>
					<p className={styles.lede}>Last updated 3 December 2026.</p>
				</div>

				<div className={styles.legalBody}>
					<p>
						This policy explains what the Aquarium Store storefront collects
						and why.
					</p>

					<h2>What we collect</h2>
					<ul>
						<li>Account details: name, email address, phone number, and password.</li>
						<li>Delivery address and the recipient details you enter at checkout.</li>
						<li>Order history, including items, amounts, and payment status.</li>
						<li>
							If you sign in with Google, the name and email address from
							your Google profile.
						</li>
					</ul>

					<h2>How we use it</h2>
					<p>
						We use this data to create and secure your account, process and
						deliver orders, show your order history, and answer order issues.
					</p>

					<h2>Payment</h2>
					<p>
						VN Pay processes card payments. The store does not receive or store
						card numbers. VietQR and cash on delivery use only the order and
						delivery details above.
					</p>

					<h2>Cookies and browser storage</h2>
					<p>
						A refresh token is stored in an HttpOnly cookie so your session can
						be restored after a reload. The access token stays in browser memory
						and is not written to persistent storage. Signing out clears the
						session.
					</p>

					<h2>Sharing</h2>
					<p>
						Delivery details are shared with the shipping provider used for your
						order. We do not sell personal data.
					</p>

					<h2>Your choices</h2>
					<p>
						You can update your name, phone number, and address from the Account
						page. This is a coursework project; the policy may change as the
						store develops, and the current version is always published here.
					</p>
				</div>
			</article>
		</div>
	);
}
