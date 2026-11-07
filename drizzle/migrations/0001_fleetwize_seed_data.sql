-- Starter records for preview and QA (source = 'seed'). Illustrative; not production data.

INSERT INTO public.facilities (id, code, name, address, location) VALUES
  ('f0000000-0000-4000-8000-000000000001', 'LAG-01', 'Lagos Central', '12 Obafemi Awolowo Way', 'Ikeja, Lagos'),
  ('f0000000-0000-4000-8000-000000000002', 'ABJ-01', 'Abuja Depot', 'Plot 45, Idu Industrial Area', 'Idu, Abuja'),
  ('f0000000-0000-4000-8000-000000000003', 'PHC-01', 'Port Harcourt Yard', '8 Trans-Amadi Road', 'Trans-Amadi, Rivers');

INSERT INTO public.vehicles (id, internal_ref, registration_number, vin, make, model, year, category, colour, fuel_type, odometer_km, facility_id, operational_status, legal_owner, current_custodian_name, current_custodian_phone) VALUES
  ('a0000000-0000-4000-8000-000000001042', 'VH-1042', 'LND-482-KA', 'JTDBR32E720045821', 'Toyota', 'Hilux', 2022, 'Pickup', 'White', 'Diesel', 48210, 'f0000000-0000-4000-8000-000000000001', 'in_facility', 'MAX Mobility Ltd', NULL, NULL),
  ('a0000000-0000-4000-8000-000000001043', 'VH-1043', 'KJA-219-XB', 'MR0FZ29G301234567', 'Toyota', 'Hiace', 2021, 'Bus', 'Silver', 'Diesel', 73400, 'f0000000-0000-4000-8000-000000000001', 'in_custody', 'MAX Mobility Ltd', 'Samuel Ade', '+234 803 000 1043'),
  ('a0000000-0000-4000-8000-000000001044', 'VH-1044', 'APP-771-LG', 'WDB9066331S445566', 'Mercedes-Benz', 'Sprinter', 2020, 'Van', 'White', 'Diesel', 60120, 'f0000000-0000-4000-8000-000000000001', 'in_facility', 'MAX Mobility Ltd', NULL, NULL),
  ('a0000000-0000-4000-8000-000000001045', 'VH-1045', 'ABC-904-FC', 'KMHCT41DAEU556677', 'Hyundai', 'H-1', 2023, 'Van', 'Grey', 'Petrol', 18950, 'f0000000-0000-4000-8000-000000000002', 'in_facility', 'MAX Mobility Ltd', NULL, NULL),
  ('a0000000-0000-4000-8000-000000001046', 'VH-1046', 'BWR-338-AB', 'JN1TBNT30Z0778899', 'Nissan', 'Navara', 2019, 'Pickup', 'Blue', 'Diesel', 98200, 'f0000000-0000-4000-8000-000000000002', 'in_facility', 'MAX Mobility Ltd', NULL, NULL),
  ('a0000000-0000-4000-8000-000000001047', 'VH-1047', 'PHC-112-RV', 'MHFXW42G5K2001122', 'Toyota', 'Corolla', 2020, 'Sedan', 'Black', 'Petrol', 55300, 'f0000000-0000-4000-8000-000000000003', 'in_custody', 'MAX Mobility Ltd', 'Fatima Yusuf', '+234 806 000 1047'),
  ('a0000000-0000-4000-8000-000000001048', 'VH-1048', 'EPE-650-LA', 'LGXCE4CB0N0334455', 'Kia', 'K2700', 2018, 'Truck', 'White', 'Diesel', 121700, 'f0000000-0000-4000-8000-000000000003', 'ownership_transferred', 'Delta Haulage Co.', NULL, NULL),
  ('a0000000-0000-4000-8000-000000001049', 'VH-1049', 'GGE-417-KD', 'SALGA2EF8EA889900', 'Ford', 'Ranger', 2024, 'Pickup', 'Red', 'Diesel', 120, 'f0000000-0000-4000-8000-000000000001', 'registered', 'MAX Mobility Ltd', NULL, NULL);

SELECT setval('public.vehicle_ref_seq', 1100, false);

-- Movements in chronological order so references read in sequence.
INSERT INTO public.movements (id, vehicle_id, movement_type, facility_id, destination_facility_id, from_label, to_label, custodian_name, custodian_phone, previous_owner, new_owner, effective_date, reason, odometer_km, condition_note, related_movement_id, actor_name, source, occurred_at) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000001042', 'check_in', 'f0000000-0000-4000-8000-000000000001', NULL, 'External', 'Lagos Central', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 45000, 'Good', NULL, 'Ifeoma Obi', 'seed', '2026-10-01T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000001043', 'check_in', 'f0000000-0000-4000-8000-000000000001', NULL, 'External', 'Lagos Central', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 72000, 'Good', NULL, 'Ifeoma Obi', 'seed', '2026-10-02T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000001044', 'check_in', 'f0000000-0000-4000-8000-000000000001', NULL, 'External', 'Lagos Central', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 59800, 'Fair', NULL, 'Tunde Bakare', 'seed', '2026-10-03T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000001045', 'check_in', 'f0000000-0000-4000-8000-000000000001', NULL, 'External', 'Lagos Central', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 18100, 'Good', NULL, 'Tunde Bakare', 'seed', '2026-10-04T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000001046', 'check_in', 'f0000000-0000-4000-8000-000000000002', NULL, 'External', 'Abuja Depot', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 97500, 'Fair', NULL, 'Grace Eze', 'seed', '2026-10-05T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000001047', 'check_in', 'f0000000-0000-4000-8000-000000000003', NULL, 'External', 'Port Harcourt Yard', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 54100, 'Good', NULL, 'Emeka Nwosu', 'seed', '2026-10-06T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000001048', 'check_in', 'f0000000-0000-4000-8000-000000000003', NULL, 'External', 'Port Harcourt Yard', NULL, NULL, NULL, NULL, NULL, 'Initial fleet intake', 121500, 'Fair', NULL, 'Emeka Nwosu', 'seed', '2026-10-07T08:00:00Z'),
  ('b0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000001048', 'ownership_transfer', 'f0000000-0000-4000-8000-000000000003', NULL, 'MAX Mobility Ltd', 'Delta Haulage Co.', NULL, NULL, 'MAX Mobility Ltd', 'Delta Haulage Co.', '2026-10-28', 'Asset disposal — sale agreement DH-2026-014', 121700, NULL, NULL, 'Aisha Bello', 'seed', '2026-10-28T10:00:00Z'),
  ('b0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000001047', 'temporary_handover', 'f0000000-0000-4000-8000-000000000003', NULL, 'Port Harcourt Yard', 'Fatima Yusuf', 'Fatima Yusuf', '+234 806 000 1047', NULL, NULL, NULL, 'Client site visits', 55300, 'Good', NULL, 'Emeka Nwosu', 'seed', '2026-11-03T17:10:00Z'),
  ('b0000000-0000-4000-8000-000000000010', 'a0000000-0000-4000-8000-000000001042', 'temporary_handover', 'f0000000-0000-4000-8000-000000000001', NULL, 'Lagos Central', 'Chinedu Okeke', 'Chinedu Okeke', '+234 802 000 1042', NULL, NULL, NULL, 'Field deliveries', 47900, 'Good', NULL, 'Ifeoma Obi', 'seed', '2026-11-05T07:30:00Z'),
  ('b0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000001045', 'facility_transfer', 'f0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 'Lagos Central', 'Abuja Depot', NULL, NULL, NULL, NULL, NULL, 'Rebalancing Abuja fleet', 18950, 'Good', NULL, 'Aisha Bello', 'seed', '2026-11-06T11:05:00Z'),
  ('b0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000001043', 'temporary_handover', 'f0000000-0000-4000-8000-000000000001', NULL, 'Lagos Central', 'Samuel Ade', 'Samuel Ade', '+234 803 000 1043', NULL, NULL, NULL, 'Staff shuttle', 73400, 'Good', NULL, 'Ifeoma Obi', 'seed', '2026-11-07T08:15:00Z'),
  ('b0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000001042', 'return', 'f0000000-0000-4000-8000-000000000001', NULL, 'Chinedu Okeke', 'Lagos Central', 'Chinedu Okeke', NULL, NULL, NULL, NULL, 'Deliveries complete', 48210, 'Good — minor scratch rear bumper', 'b0000000-0000-4000-8000-000000000010', 'Tunde Bakare', 'seed', '2026-11-07T09:42:00Z');

INSERT INTO public.maintenance_work_orders (id, vehicle_id, facility_id, title, description, category, priority, status, reported_by_name, assignee_name, vendor, estimated_cost, actual_cost, odometer_km, reported_at, scheduled_for, due_date, started_at, completed_at, completed_by_name, completion_notes, closed_at) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000001047', 'f0000000-0000-4000-8000-000000000003', 'Windscreen replacement', 'Crack across driver side', 'Corrective', 'medium', 'closed', 'Emeka Nwosu', 'PH Glass Works', 'PH Glass Works', 180000, 172500, 54900, '2026-10-24T09:00:00Z', '2026-10-29', '2026-10-30', '2026-10-29T08:00:00Z', '2026-10-30T15:00:00Z', 'Emeka Nwosu', 'Replaced with OEM glass; invoice PHG-3381', '2026-10-31T12:00:00Z'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000001045', 'f0000000-0000-4000-8000-000000000002', 'Tyre rotation and alignment', NULL, 'Preventive', 'low', 'completed', 'Grace Eze', 'Abuja Fleet Services', 'Abuja Fleet Services', 45000, 42000, 18950, '2026-11-04T10:00:00Z', '2026-11-05', '2026-11-05', '2026-11-05T09:00:00Z', '2026-11-05T13:40:00Z', 'Grace Eze', 'Rotation done; alignment within spec', NULL),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000001042', 'f0000000-0000-4000-8000-000000000001', 'Air-conditioning not cooling', 'Reported by driver on return', 'Corrective', 'low', 'reported', 'Tunde Bakare', NULL, NULL, NULL, NULL, 48210, '2026-11-06T09:20:00Z', NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000001046', 'f0000000-0000-4000-8000-000000000002', 'Brake pads worn — front axle', 'Grinding noise when braking', 'Corrective', 'high', 'scheduled', 'Grace Eze', NULL, NULL, 95000, NULL, 98200, '2026-11-06T15:00:00Z', '2026-11-09', '2026-11-09', NULL, NULL, NULL, NULL, NULL),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000001044', 'f0000000-0000-4000-8000-000000000001', 'Scheduled 60,000 km service', 'Oil, filters, belts inspection', 'Preventive', 'medium', 'in_progress', 'Tunde Bakare', 'City Auto Care', 'City Auto Care', 210000, NULL, 60120, '2026-11-05T08:00:00Z', '2026-11-07', '2026-11-08', '2026-11-07T10:10:00Z', NULL, NULL, NULL, NULL);

INSERT INTO public.maintenance_events (work_order_id, from_status, to_status, note, actor_name, created_at) VALUES
  ('c0000000-0000-4000-8000-000000000001', NULL, 'reported', 'Crack reported at inspection', 'Emeka Nwosu', '2026-10-24T09:00:00Z'),
  ('c0000000-0000-4000-8000-000000000001', 'reported', 'scheduled', 'Booked with PH Glass Works', 'Emeka Nwosu', '2026-10-25T10:00:00Z'),
  ('c0000000-0000-4000-8000-000000000001', 'scheduled', 'in_progress', NULL, 'Emeka Nwosu', '2026-10-29T08:00:00Z'),
  ('c0000000-0000-4000-8000-000000000001', 'in_progress', 'completed', 'Replaced with OEM glass', 'Emeka Nwosu', '2026-10-30T15:00:00Z'),
  ('c0000000-0000-4000-8000-000000000001', 'completed', 'closed', 'Invoice verified', 'Aisha Bello', '2026-10-31T12:00:00Z'),
  ('c0000000-0000-4000-8000-000000000002', NULL, 'reported', NULL, 'Grace Eze', '2026-11-04T10:00:00Z'),
  ('c0000000-0000-4000-8000-000000000002', 'reported', 'scheduled', NULL, 'Grace Eze', '2026-11-04T11:00:00Z'),
  ('c0000000-0000-4000-8000-000000000002', 'scheduled', 'in_progress', NULL, 'Grace Eze', '2026-11-05T09:00:00Z'),
  ('c0000000-0000-4000-8000-000000000002', 'in_progress', 'completed', 'Alignment within spec', 'Grace Eze', '2026-11-05T13:40:00Z'),
  ('c0000000-0000-4000-8000-000000000003', NULL, 'reported', 'Reported by driver on return', 'Tunde Bakare', '2026-11-06T09:20:00Z'),
  ('c0000000-0000-4000-8000-000000000004', NULL, 'reported', 'Grinding noise when braking', 'Grace Eze', '2026-11-06T15:00:00Z'),
  ('c0000000-0000-4000-8000-000000000004', 'reported', 'scheduled', 'Parts ordered; workshop slot 9 Nov', 'Aisha Bello', '2026-11-06T16:30:00Z'),
  ('c0000000-0000-4000-8000-000000000005', NULL, 'reported', NULL, 'Tunde Bakare', '2026-11-05T08:00:00Z'),
  ('c0000000-0000-4000-8000-000000000005', 'reported', 'scheduled', NULL, 'Tunde Bakare', '2026-11-05T09:00:00Z'),
  ('c0000000-0000-4000-8000-000000000005', 'scheduled', 'in_progress', 'Vehicle with City Auto Care', 'Tunde Bakare', '2026-11-07T10:10:00Z');

INSERT INTO public.audit_events (actor_name, action, entity_type, entity_id, entity_label, facility_id, outcome, reason, created_at) VALUES
  ('Aisha Bello', 'Permanent ownership transfer recorded', 'movement', 'b0000000-0000-4000-8000-000000000008', 'EPE-650-LA', 'f0000000-0000-4000-8000-000000000003', 'success', 'Asset disposal', '2026-10-28T10:00:00Z'),
  ('Emeka Nwosu', 'Temporary handover recorded', 'movement', 'b0000000-0000-4000-8000-000000000009', 'PHC-112-RV', 'f0000000-0000-4000-8000-000000000003', 'success', NULL, '2026-11-03T17:10:00Z'),
  ('Aisha Bello', 'Facility transfer recorded', 'movement', 'b0000000-0000-4000-8000-000000000011', 'ABC-904-FC', 'f0000000-0000-4000-8000-000000000001', 'success', 'Rebalancing Abuja fleet', '2026-11-06T11:05:00Z'),
  ('Emeka Nwosu', 'Facility transfer attempted', 'vehicle', 'a0000000-0000-4000-8000-000000001047', 'PHC-112-RV', 'f0000000-0000-4000-8000-000000000003', 'denied', 'Analysts cannot initiate facility transfers', '2026-11-07T08:02:00Z'),
  ('Ifeoma Obi', 'Vehicle registered', 'vehicle', 'a0000000-0000-4000-8000-000000001049', 'GGE-417-KD', 'f0000000-0000-4000-8000-000000000001', 'success', NULL, '2026-11-07T07:30:00Z'),
  ('Ifeoma Obi', 'Temporary handover recorded', 'movement', 'b0000000-0000-4000-8000-000000000012', 'KJA-219-XB', 'f0000000-0000-4000-8000-000000000001', 'success', NULL, '2026-11-07T08:15:00Z'),
  ('Tunde Bakare', 'Return recorded', 'movement', 'b0000000-0000-4000-8000-000000000013', 'LND-482-KA', 'f0000000-0000-4000-8000-000000000001', 'success', NULL, '2026-11-07T09:42:00Z');
