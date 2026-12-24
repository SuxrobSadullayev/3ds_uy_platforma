CREATE TABLE "holding_details" (
	"holding_id" uuid PRIMARY KEY NOT NULL,
	"type" "property_type" NOT NULL,
	"rooms" integer NOT NULL,
	"floor" integer,
	"total_floors" integer,
	"year_built" integer
);
--> statement-breakpoint
ALTER TABLE "holding_details" ADD CONSTRAINT "holding_details_holding_id_holdings_id_fk" FOREIGN KEY ("holding_id") REFERENCES "public"."holdings"("id") ON DELETE cascade ON UPDATE no action;