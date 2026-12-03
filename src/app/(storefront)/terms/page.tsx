import type { Metadata } from "next";
import styles from "../info-page.module.css";

export const metadata: Metadata = {
	title: "Terms of Service",
	description:
		"Terms for using the Aquarium Store account, orders, payment, and returns.",
};

export default function TermsPage() {
	return (
		<div className={styles.page}>
			<article
				className={`${styles.faqHero} page-container`}
				aria-labelledby="terms-title"
			>
				<div className={styles.asideIntro}>
					<p className="eyebrow">Legal</p>
					<h1 id="terms-title">Terms of Service</h1>
					<p className={styles.lede}>Last updated 3 December 2026.</p>
				</div>

				<div className={styles.legalBody}>
					<p>
						These terms cover your use of the Aquarium Store storefront. By
						creating an account or placing an order, you agree to them.
					</p>

					<h2>Accounts</h2>
					<p>
						You need an account to add items to a cart and place an order. Keep
						your name, email, phone number, and delivery address accurate. Keep
						your password private and tell us if you think someone else can
						access your account.
					</p>

					<h2>Orders and pricing</h2>
					<p>
						Prices are shown in Vietnamese dong. An order is confirmed only
						after the store accepts it. Stock is limited, so an item may become
						unavailable after you place an order. If that happens, the store may
						cancel the item and refund the amount paid for it.
					</p>

					<h2>Payment</h2>
					<p>
						Card payments are handled by VN Pay. VietQR and cash on delivery are
						also offered at checkout. The store does not receive or store card
						numbers. Payment status comes from the payment provider, not from
						your browser.
					</p>

					<h2>Livestock and returns</h2>
					<p>
						Report livestock losses within 24 hours of delivery and include
						photos of the packaging and animals. Unopened dry goods can be
						returned within 30 days of delivery. Livestock, opened food, and
						medications cannot be returned for health reasons.
					</p>

					<h2>Changes</h2>
					<p>
						This is a coursework project, so the store and these terms may change
						as it develops. The current version is always published on this page.
					</p>
				</div>
			</article>
		</div>
	);
}
