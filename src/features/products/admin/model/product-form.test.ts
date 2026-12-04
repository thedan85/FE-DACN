import { expect, it } from "vitest";

import type { Category } from "../../types";
import {
	categoryOptions,
	productCategoryOptions,
	toProductCreateInput,
	validateProductForm,
} from "./product-form";

/**
 * The create form's rules, independent of the component that renders them.
 *
 * The backend is the authority (`ProductCreateRequest`: name `@NotBlank` and
 * ≤255, description `@NotBlank`), so anything the client rejects must be
 * something the API would reject too — a client that is stricter than the API
 * blocks valid work, and one that is looser wastes a round trip.
 */

const categories: Category[] = [
	{
		categoryId: "livestock",
		name: "Livestock",
		slug: "livestock",
		parentCategoryId: null,
		deleted: false,
		createdAt: "",
		updatedAt: "",
	},
	{
		categoryId: "freshwater-fish",
		name: "Freshwater fish",
		slug: "freshwater-fish",
		parentCategoryId: "livestock",
		deleted: false,
		createdAt: "",
		updatedAt: "",
	},
	{
		categoryId: "plants",
		name: "Plants",
		slug: "plants",
		parentCategoryId: null,
		deleted: false,
		createdAt: "",
		updatedAt: "",
	},
];

it("accepts a name and description, the two fields the API requires", () => {
	expect(
		validateProductForm({
			name: "Blue Dream Shrimp",
			description: "Hardy shrimp.",
			price: 15000,
		}),
	).toEqual({});
});

it("rejects a blank or whitespace-only name", () => {
	// `@NotBlank` on the backend: whitespace is blank, not a value.
	expect(validateProductForm({ name: "", description: "x" }).name).toBeDefined();
	expect(validateProductForm({ name: "   ", description: "x" }).name).toBeDefined();
});

it("rejects a blank description, which the API also requires", () => {
	expect(
		validateProductForm({ name: "x", description: "" }).description,
	).toBeDefined();
});

it("rejects a name longer than the column allows", () => {
	// `@Size(max = 255)` on ProductCreateRequest.name.
	expect(
		validateProductForm({ name: "a".repeat(255), description: "x" }).name,
	).toBeUndefined();
	expect(
		validateProductForm({ name: "a".repeat(256), description: "x" }).name,
	).toBeDefined();
});

it("rejects a slug the backend would answer 400 for", () => {
	expect(
		validateProductForm({ name: "x", description: "y", slug: "Bad Slug" }).slug,
	).toBeDefined();
	expect(
		validateProductForm({ name: "x", description: "y", slug: "good-slug" }).slug,
	).toBeUndefined();
});

it("rejects a negative or non-finite default-variant price", () => {
	expect(
		validateProductForm({ name: "x", description: "y", price: -1 }).price,
	).toBeDefined();
	expect(
		validateProductForm({ name: "x", description: "y", price: Number.NaN }).price,
	).toBeDefined();
	expect(
		validateProductForm({ name: "x", description: "y", price: 0 }).price,
	).toBeUndefined();
});

it("rejects a negative or fractional stock when one is given", () => {
	expect(
		validateProductForm({ name: "x", description: "y", price: 10000, stock: -1 }).stock,
	).toBeDefined();
	expect(
		validateProductForm({ name: "x", description: "y", price: 10000, stock: 1.5 }).stock,
	).toBeDefined();
	expect(
		validateProductForm({ name: "x", description: "y", price: 10000 }).stock,
	).toBeUndefined();
});

it("builds the request body with an explicit status and no empty strings", () => {
	// `status` is always sent: the backend persists what the request asks for but
	// defaults an omitted status to ACTIVE, which would publish a draft-first
	// form's product by accident.
	const input = toProductCreateInput({
		name: "  Blue Dream Shrimp  ",
		description: "Hardy shrimp.",
		detailDescription: "",
		categoryId: "",
		slug: "",
		status: "DRAFT",
		price: 15000,
	});

	expect(input).toEqual({
		name: "Blue Dream Shrimp",
		description: "Hardy shrimp.",
		status: "DRAFT",
		price: 15000,
		stock: 0,
	});
	// An empty slug must be *absent*, not "": the backend derives one from the
	// name when the field is null, but rejects an empty string as an invalid slug.
	expect("slug" in input).toBe(false);
	expect("categoryId" in input).toBe(false);
	expect("detailDescription" in input).toBe(false);
});

it("keeps a supplied slug and category", () => {
	const input = toProductCreateInput({
		name: "Blue Dream Shrimp",
		description: "Hardy shrimp.",
		categoryId: "livestock",
		slug: "blue-dream-shrimp",
		status: "ACTIVE",
		price: 15000,
		stock: 7,
	});

	expect(input.categoryId).toBe("livestock");
	expect(input.slug).toBe("blue-dream-shrimp");
	expect(input.status).toBe("ACTIVE");
	expect(input.price).toBe(15000);
	expect(input.stock).toBe(7);
});

it("keeps all categories available to the category parent picker", () => {
	expect(categoryOptions(categories).map((option) => option.value)).toEqual([
		"livestock",
		"freshwater-fish",
		"plants",
	]);
});

it("offers only leaf categories and keeps root leaves selectable", () => {
	const options = productCategoryOptions(categories);

	expect(options).toEqual([
		{ value: "freshwater-fish", label: "Livestock / Freshwater fish" },
		{ value: "plants", label: "Plants" },
	]);
});

it("shows an existing non-leaf category as disabled during edit", () => {
	expect(productCategoryOptions(categories, "livestock")).toEqual([
		{ value: "freshwater-fish", label: "Livestock / Freshwater fish" },
		{ value: "plants", label: "Plants" },
		{ value: "livestock", label: "Livestock", disabled: true },
	]);
});
