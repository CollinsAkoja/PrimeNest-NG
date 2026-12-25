-- New listing categories. A new enum value can only be used after this migration commits, so rules that use them are in migration 18.
alter type public.property_category add value if not exists 'hotel_room';
alter type public.property_category add value if not exists 'event_hall';
alter type public.listing_type add value if not exists 'event';
