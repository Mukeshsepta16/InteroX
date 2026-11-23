/**
 * Seeds the minimum data needed to use the platform:
 *   - one account per role (change these passwords before going live!)
 *   - service catalogue, materials, products, a welcome coupon
 *   - inspiration-gallery references
 * It deliberately creates NO portfolio projects: the portfolio must only ever show genuine completed work.
 *
 *   npm run seed            # idempotent: never overwrites existing rows
 *   npm run seed -- --demo  # also adds a sample enquiry/booking so the dashboards aren't empty
 */
import { config } from '../config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { Service } from '../models/Service';
import { Material, Product, Coupon } from '../models/CatalogOps';
import { DesignReference } from '../models/DesignReference';
import { Project } from '../models/Project';
import { Booking } from '../models/Booking';
import { Quotation } from '../models/Quotation';
import { SupportTicket } from '../models/SupportTicket';
import { Design } from '../models/Design';
import { RateCard } from '../models/RateCard';
import { nextCode } from '../utils/http';

const USERS = [
  { name: 'Super Admin', email: 'admin@interiox.in', password: 'Admin@1234', role: 'super_admin' },
  { name: 'Operations Admin', email: 'ops@interiox.in', password: 'Admin@1234', role: 'admin' },
  { name: 'Asha Designer', email: 'designer@interiox.in', password: 'Designer@1234', role: 'interior_designer' },
  { name: 'Ravi Technician', email: 'technician@interiox.in', password: 'Tech@1234', role: 'technician' },
  { name: 'Meera Support', email: 'support@interiox.in', password: 'Support@1234', role: 'customer_support' },
  { name: 'Demo Customer', email: 'customer@interiox.in', password: 'Customer@1234', role: 'customer' },
];

const SERVICES = [
  ['False Ceiling Design', 'Modular', 65000], ['Modular Kitchen Installation', 'Modular', 150000], ['Wardrobe & Storage Solutions', 'Modular', 45000],
  ['Painting & Wall Finishing', 'Painting', 18000], ['Wallpaper Installation', 'Painting', 8000], ['Electrical & Lighting', 'Electrical', 25000],
  ['Flooring & Tiling', 'Flooring', 55000], ['Bathroom Renovation', 'Renovation', 85000], ['Carpentry & Custom Furniture', 'Carpentry', 35000],
  ['TV Unit Design', 'Carpentry', 22000], ['Small Repairs & Maintenance', 'Repairs', 1500], ['Plumbing', 'Repairs', 1200], ['Furniture Polishing', 'Repairs', 3000],
] as const;

const MATERIALS = [
  ['Premium Emulsion (2 coats)', 'Painting', 'sq.ft', 24, 'Asian Paints', 'Matt', '#F2EBDD'],
  ['Vitrified Tiles 800x800', 'Flooring', 'sq.ft', 95, 'Kajaria', 'Glossy', '#D9D2C5'],
  ['Engineered Oak Flooring', 'Flooring', 'sq.ft', 190, 'Pergo', 'Natural', '#B89B72'],
  ['Gypsum False Ceiling', 'Ceiling', 'sq.ft', 110, 'Saint-Gobain', 'Plain', '#FFFFFF'],
  ['Laminate – Walnut', 'Carpentry', 'sq.ft', 85, 'Merino', 'Textured', '#6B4A33'],
] as const;

const REFS = [
  ['Warm Minimal Bedroom', 'Room designs', 'Bedroom', 'Minimalist', 'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=800', ['#F5F5F0', '#B89B72', '#242424']],
  ['Scandinavian Living Room', 'Room designs', 'Living room', 'Scandinavian', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800', ['#FAFAF8', '#E8D5C0', '#6B8E6B']],
  ['Modern Kitchen', 'Room designs', 'Kitchen', 'Modern', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800', ['#F5F5F0', '#2C2C2C', '#D4AF37']],
  ['Luxury Dining', 'Room designs', 'Dining room', 'Luxury', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=800', ['#1C1C1C', '#D4AF37', '#F5F0E8']],
  ['Playful Kids Room', 'Room designs', 'Kids room', 'Contemporary', 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800', ['#F9F5F0', '#E05C2A', '#A8B8C0']],
  ['Spa Bathroom', 'Room designs', 'Bathroom', 'Luxury', 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=800', ['#FFFFFF', '#9E9E9E', '#C9A96E']],
  ['Home Office Nook', 'Small-space ideas', 'Office', 'Minimalist', 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800', ['#FFFFFF', '#F0EDE8', '#1A1A1A']],
] as const;

async function main() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  const demo = process.argv.includes('--demo');

  for (const u of USERS) {
    if (await User.exists({ email: u.email })) { console.log(`• exists   ${u.email}`); continue; }
    await User.create({ name: u.name, email: u.email, role: u.role, passwordHash: await bcrypt.hash(u.password, 12) });
    console.log(`+ created  ${u.email}  (${u.role})  password: ${u.password}`);
  }
  for (const [name, category, startingPriceInr] of SERVICES) {
    await Service.updateOne({ name }, { $setOnInsert: { name, category, startingPriceInr, isActive: true } }, { upsert: true });
  }
  for (const [name, category, unit, unitRateInr, brand, finish, swatchHex] of MATERIALS) {
    await Material.updateOne({ name }, { $setOnInsert: { name, category, unit, unitRateInr, brand, finish, swatchHex } }, { upsert: true });
  }
  await Product.updateOne({ sku: 'SKU-BED-001' }, { $setOnInsert: { name: 'Solid Wood Queen Bed', sku: 'SKU-BED-001', category: 'Furniture', priceInr: 38000, description: 'Teak finish, hydraulic storage' } }, { upsert: true });
  await Coupon.updateOne({ code: 'WELCOME10' }, { $setOnInsert: { code: 'WELCOME10', description: '10% off your first project', discountType: 'percentage', discountValue: 10, maxDiscountInr: 15000, validUntil: new Date(Date.now() + 365 * 86400_000) } }, { upsert: true });
  for (const [title, category, roomType, designStyle, imageUrl, colorPalette] of REFS) {
    await DesignReference.updateOne({ title }, { $setOnInsert: { title, category, roomType, designStyle, imageUrl, colorPalette, tags: [designStyle.toLowerCase()] } }, { upsert: true });
  }
  console.log('✔ catalogue, materials, coupon and inspiration gallery ready');

  // ── BuildSense: RateCard seed ────────────────────────────────────────────────
  const RATE_CARDS = [
    { category: 'painting',      name: 'Premium Emulsion 2 coats',       unit: 'sqft',    economy:  18, standard:  25, premium:   45 },
    { category: 'flooring',      name: 'Vitrified tiles 800x800',         unit: 'sqft',    economy:  80, standard: 110, premium:  180 },
    { category: 'flooring',      name: 'Engineered hardwood flooring',    unit: 'sqft',    economy: 120, standard: 190, premium:  350 },
    { category: 'flooring',      name: 'Italian marble',                  unit: 'sqft',    economy: 250, standard: 380, premium:  500 },
    { category: 'false_ceiling', name: 'Gypsum false ceiling',            unit: 'sqft',    economy:  90, standard: 120, premium:  215 },
    { category: 'false_ceiling', name: 'POP false ceiling',               unit: 'sqft',    economy:  60, standard:  90, premium:  150 },
    { category: 'furniture',     name: 'Modular furniture (bedroom)',      unit: 'sqft',    economy: 320, standard: 480, premium:  900 },
    { category: 'furniture',     name: 'Modular kitchen (base + wall)',    unit: 'sqft',    economy: 850, standard:1200, premium: 2200 },
    { category: 'lighting',      name: 'LED downlights',                  unit: 'nos',     economy: 350, standard: 650, premium: 1200 },
    { category: 'lighting',      name: 'LED strip lights',                unit: 'rft',     economy:  80, standard: 140, premium:  260 },
    { category: 'curtains',      name: 'Curtains with track hardware',    unit: 'rft',     economy: 280, standard: 400, premium:  900 },
    { category: 'carpentry',     name: 'Built-in wardrobe',               unit: 'sqft',    economy: 850, standard:1200, premium: 2200 },
    { category: 'carpentry',     name: 'TV unit with back panel',         unit: 'sqft',    economy: 600, standard: 950, premium: 1800 },
    { category: 'electrical',    name: 'Wiring point (light/fan)',        unit: 'nos',     economy: 800, standard:1200, premium: 1800 },
    { category: 'electrical',    name: 'AC wiring point',                 unit: 'nos',     economy:1200, standard:1800, premium: 2500 },
    { category: 'labour',        name: 'Site labour (supervision)',       unit: 'lumpsum', economy:15000, standard:25000, premium:45000 },
    { category: 'wallpaper',     name: 'Wallpaper (non-woven)',           unit: 'sqft',    economy:  55, standard:  85, premium:  160 },
    { category: 'tiles',         name: 'Bathroom wall tiles',             unit: 'sqft',    economy:  70, standard: 100, premium:  180 },
    { category: 'tiles',         name: 'Bathroom floor tiles',            unit: 'sqft',    economy:  75, standard: 110, premium:  200 },
    { category: 'glass',         name: 'Shower enclosure (toughened)',    unit: 'nos',     economy:8000, standard:14000, premium:28000 },
  ] as const;
  for (const rc of RATE_CARDS) {
    await RateCard.updateOne(
      { category: rc.category, name: rc.name },
      { $setOnInsert: { ...rc, isActive: true } },
      { upsert: true }
    );
  }
  console.log('✔ rate cards seeded (BuildSense)');

  if (demo) {
    const customer: any = await User.findOne({ email: 'customer@interiox.in' });
    const designer: any = await User.findOne({ email: 'designer@interiox.in' });
    const technician: any = await User.findOne({ email: 'technician@interiox.in' });
    const support: any = await User.findOne({ email: 'support@interiox.in' });

    if (customer) {
      const projectSpecs = [
        {
          title: 'Master bedroom makeover (demo)',
          status: 'In Progress',
          progressPercentage: 68,
          roomType: 'Bedroom',
          designStyle: 'Minimalist',
          budgetInr: 80000,
          address: 'Indiranagar, Bengaluru',
          description: 'A calm master bedroom refresh with custom wardrobes, warm lighting and a feature wall.',
        },
        {
          title: 'Open kitchen renovation (demo)',
          status: 'Quotation',
          progressPercentage: 38,
          roomType: 'Kitchen',
          designStyle: 'Modern',
          budgetInr: 240000,
          address: 'Whitefield, Bengaluru',
          description: 'Modular kitchen redesign with island counter, integrated appliances and soft-close storage.',
        },
        {
          title: 'Living room accent makeover (demo)',
          status: 'Completed',
          progressPercentage: 100,
          roomType: 'Living room',
          designStyle: 'Scandinavian',
          budgetInr: 125000,
          address: 'Koramangala, Bengaluru',
          description: 'Completed living room update with TV unit, false ceiling and textured accent wall.',
          isPortfolioPublished: true,
          beforeImageUrls: ['https://images.unsplash.com/photo-1484101403633-562f891dc635?w=800'],
          afterImageUrls: ['https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800'],
          customerFeedback: 'The team understood our style perfectly and delivered exactly what we envisioned.',
        },
      ];

      const projects: any[] = [];
      for (const spec of projectSpecs) {
        const existing = await Project.findOne({ customerId: customer._id, title: spec.title });
        if (existing) {
          projects.push(existing);
        } else {
          projects.push(await Project.create({
            projectCode: nextCode('PRJ', 5),
            customerId: customer._id,
            assignedDesignerId: designer?._id,
            assignedTechnicianId: technician?._id,
            ...spec,
          }));
        }
      }

      const bookingSpecs = [
        {
          serviceCategory: 'Site Inspection',
          description: 'Measure bedroom dimensions and confirm electrical and wardrobe points.',
          scheduledDate: new Date(Date.now() + 3 * 86400_000),
          timeSlot: '10:00 AM - 12:00 PM',
          address: 'Indiranagar, Bengaluru',
          status: 'confirmed',
          projectId: projects[0]._id,
        },
        {
          serviceCategory: 'Modular Kitchen Consultation',
          description: 'Review the proposed kitchen layout and material selections.',
          scheduledDate: new Date(Date.now() + 7 * 86400_000),
          timeSlot: '2:00 PM - 4:00 PM',
          address: 'Whitefield, Bengaluru',
          status: 'pending',
          projectId: projects[1]._id,
        },
        {
          serviceCategory: 'Final Quality Check',
          description: 'Completed living room installation follow-up.',
          scheduledDate: new Date(Date.now() - 5 * 86400_000),
          timeSlot: '11:00 AM - 1:00 PM',
          address: 'Koramangala, Bengaluru',
          status: 'completed',
          projectId: projects[2]._id,
        },
      ];
      for (const spec of bookingSpecs) {
        await Booking.updateOne(
          { customerId: customer._id, projectId: spec.projectId, serviceCategory: spec.serviceCategory },
          { $setOnInsert: { bookingNumber: nextCode('BKG', 6), customerId: customer._id, assignedTo: technician?._id, ...spec } },
          { upsert: true }
        );
      }

      await Quotation.updateOne(
        { customerId: customer._id, title: 'Kitchen renovation quotation (demo)' },
        {
          $setOnInsert: {
            quotationNumber: nextCode('QT', 6),
            title: 'Kitchen renovation quotation (demo)',
            customerId: customer._id,
            projectId: projects[1]._id,
            createdBy: designer?._id,
            items: [
              { description: 'Modular base and wall cabinets', quantity: 1, unitPrice: 165000, amount: 165000 },
              { description: 'Quartz countertop', quantity: 12, unitPrice: 2450, amount: 29400 },
              { description: 'Lighting and accessories', quantity: 1, unitPrice: 28000, amount: 28000 },
            ],
            subtotal: 222400,
            taxPercent: 18,
            taxAmount: 40032,
            discount: 15000,
            totalAmount: 247432,
            status: 'sent',
            validUntil: new Date(Date.now() + 14 * 86400_000),
            notes: 'Includes standard installation and a two-year service warranty.',
          },
        },
        { upsert: true }
      );

      await Quotation.updateOne(
        { customerId: customer._id, title: 'Bedroom furnishing quotation (demo)' },
        {
          $setOnInsert: {
            quotationNumber: nextCode('QT', 6),
            title: 'Bedroom furnishing quotation (demo)',
            customerId: customer._id,
            projectId: projects[0]._id,
            createdBy: designer?._id,
            items: [
              { description: 'Custom wardrobe', quantity: 1, unitPrice: 52000, amount: 52000 },
              { description: 'Feature wall and painting', quantity: 1, unitPrice: 18000, amount: 18000 },
              { description: 'Ambient lighting', quantity: 1, unitPrice: 12000, amount: 12000 },
            ],
            subtotal: 82000,
            taxPercent: 18,
            taxAmount: 14760,
            discount: 5000,
            totalAmount: 91760,
            status: 'approved',
            validUntil: new Date(Date.now() + 30 * 86400_000),
          },
        },
        { upsert: true }
      );

      await SupportTicket.updateOne(
        { customerId: customer._id, subject: 'Update on bedroom wardrobe installation' },
        {
          $setOnInsert: {
            ticketNumber: nextCode('TKT', 6),
            customerId: customer._id,
            projectId: projects[0]._id,
            subject: 'Update on bedroom wardrobe installation',
            description: 'Please share an update on the expected wardrobe installation date.',
            priority: 'medium',
            status: 'in_progress',
            category: 'General Enquiry',
            assignedTo: support?._id,
            replies: [{ authorId: support?._id, authorName: 'Meera Support', authorRole: 'customer_support', message: 'We have checked the schedule. The installation team will confirm the slot shortly.', at: new Date() }],
          },
        },
        { upsert: true }
      );

      await Design.updateOne(
        { userId: customer._id, aiJobId: 'demo-living-room-scandinavian' },
        {
          $setOnInsert: {
            userId: customer._id,
            aiJobId: 'demo-living-room-scandinavian',
            status: 'completed',
            progress: 100,
            roomType: 'Living room',
            designStyle: 'Scandinavian',
            preferredColors: ['#FAFAF8', '#E8D5C0', '#6B8E6B'],
            requiredFurniture: ['Sofa', 'Coffee table', 'TV unit'],
            budgetInr: 125000,
            dimensions: { length_ft: 18, width_ft: 14, height_ft: 10 },
            concepts: [{ id: 'concept-1', title: 'Warm Scandinavian Living', imageUrl: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800' }],
            isFavourite: true,
            provider: 'demo',
          },
        },
        { upsert: true }
      );

      await Design.updateOne(
        { userId: customer._id, aiJobId: 'demo-kitchen-modern' },
        {
          $setOnInsert: {
            userId: customer._id,
            aiJobId: 'demo-kitchen-modern',
            status: 'completed',
            progress: 100,
            roomType: 'Kitchen',
            designStyle: 'Modern',
            preferredColors: ['#F5F5F0', '#2C2C2C', '#D4AF37'],
            requiredFurniture: ['Base cabinets', 'Island counter', 'Breakfast stools'],
            budgetInr: 240000,
            dimensions: { length_ft: 16, width_ft: 10, height_ft: 10 },
            concepts: [{ id: 'concept-1', title: 'Modern Kitchen with Island', imageUrl: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800' }],
            isFavourite: false,
            provider: 'demo',
          },
        },
        { upsert: true }
      );

      console.log('✔ demo projects, bookings, quotations, tickets and AI designs added');
    }
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
