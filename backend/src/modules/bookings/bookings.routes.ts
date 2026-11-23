
import { Router } from 'express';
import {
  Booking,
  BOOKING_STATUSES,
  REQUEST_TYPES,
  REPAIR_URGENCY,
  REPAIR_ISSUE_TYPES,
} from '../../models/Booking';
import { User } from '../../models/User';
import {
  ah,
  badRequest,
  canonical,
  forbidden,
  isId,
  nextCode,
  notFound,
  pick,
  role as roleOf,
  uid,
} from '../../utils/http';
import { isAdmin } from '../../utils/roles';

const router = Router();

const POPULATE = [
  { path: 'customerId', select: 'name email phone' },
  { path: 'assignedTo', select: 'name email role phone' },
];

function scope(req: any): Record<string, any> {
  const r = roleOf(req);

  if (isAdmin(r) || r === 'customer_support') return {};

  if (r === 'interior_designer' || r === 'technician') {
    return { assignedTo: uid(req) };
  }

  return { customerId: uid(req) };
}

const photoOk = (p: any) =>
  typeof p === 'string' &&
  /^(\/uploads\/|https?:\/\/)/.test(p);

// GET /bookings
router.get(
  '/bookings',
  ah(async (req, res) => {
    const filter: Record<string, any> = scope(req);

    const status = canonical(req.query.status, BOOKING_STATUSES);
    if (status) filter.status = status;

    const requestType = canonical(req.query.requestType, REQUEST_TYPES);
    if (requestType) filter.requestType = requestType;

    if (req.query.urgency) {
      const urgency = canonical(req.query.urgency, REPAIR_URGENCY);
      if (urgency) filter.urgency = urgency;
    }

    const bookings = await Booking.find(filter)
      .populate(POPULATE)
      .sort({ createdAt: -1 })
      .limit(500);

    res.json({ success: true, data: bookings });
  })
);

// POST /bookings
// Customer creates service, repair, consultation or site inspection.
router.post(
  '/bookings',
  ah(async (req, res) => {
    const r = roleOf(req);

    if (r !== 'customer' && !isAdmin(r)) forbidden();

    const body = pick(req.body, [
      'serviceId',
      'serviceCategory',
      'serviceName',
      'description',
      'address',
      'timeSlot',
      'scheduledDate',
      'notes',
      'photos',
      'projectId',
      'customerId',
      'requestType',
      'issueType',
      'urgency',
    ]);

    const category = String(
      body.serviceCategory || body.serviceName || ''
    ).trim();

    if (!category) badRequest('serviceCategory is required');

    const when = new Date(body.scheduledDate);

    if (!body.scheduledDate || Number.isNaN(when.getTime())) {
      badRequest('A valid scheduledDate is required');
    }

    if (when.getTime() < Date.now() - 24 * 3600_000) {
      badRequest('scheduledDate cannot be in the past');
    }

    const requestType =
      canonical(body.requestType, REQUEST_TYPES) || 'service';

    const urgency =
      canonical(body.urgency, REPAIR_URGENCY) || 'normal';

    const issueType = body.issueType
      ? canonical(body.issueType, REPAIR_ISSUE_TYPES)
      : undefined;

    if (requestType === 'repair' && !issueType) {
      badRequest(
        `Repair issueType must be one of: ${REPAIR_ISSUE_TYPES.join(', ')}`
      );
    }

    let customerId = uid(req);

    if (isAdmin(r)) {
      if (!isId(body.customerId)) {
        badRequest('customerId is required when booking on behalf of a customer');
      }

      if (!(await User.exists({
        _id: body.customerId,
        role: 'customer',
        isActive: true,
      }))) {
        badRequest('customerId must refer to an active customer');
      }

      customerId = body.customerId;
    }

    if (body.projectId && !isId(body.projectId)) {
      badRequest('Invalid projectId');
    }

    const photos = Array.isArray(body.photos)
      ? body.photos.filter(photoOk).slice(0, 8)
      : [];

    const booking: any = await Booking.create({
      bookingNumber: nextCode('BKG', 6),
      customerId,
      serviceId: body.serviceId ? String(body.serviceId) : undefined,
      serviceCategory: category.slice(0, 150),
      description: body.description
        ? String(body.description).slice(0, 5000)
        : undefined,
      address: body.address
        ? String(body.address).slice(0, 1000)
        : undefined,
      timeSlot: body.timeSlot
        ? String(body.timeSlot).slice(0, 100)
        : undefined,
      scheduledDate: when,
      notes: body.notes
        ? String(body.notes).slice(0, 2000)
        : undefined,
      photos,
      projectId: body.projectId || undefined,
      requestType,
      issueType,
      urgency,
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      data: await booking.populate(POPULATE),
    });
  })
);

// GET /bookings/:id
router.get(
  '/bookings/:id',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid booking id');

    const booking = await Booking.findOne({
      _id: req.params.id,
      ...scope(req),
    }).populate(POPULATE);

    if (!booking) notFound('Booking');

    res.json({ success: true, data: booking });
  })
);

// PATCH /bookings/:id
router.patch(
  '/bookings/:id',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid booking id');

    const r = roleOf(req);

    const booking: any = await Booking.findOne({
      _id: req.params.id,
      ...scope(req),
    });

    if (!booking) notFound('Booking');

    let allowed: string[];

    if (isAdmin(r)) {
      allowed = [
        'status',
        'scheduledDate',
        'timeSlot',
        'assignedTo',
        'assignedTechnicianId',
        'notes',
        'projectId',
        'address',
        'urgency',
      ];
    } else if (r === 'interior_designer' || r === 'technician') {
      allowed = ['status', 'notes', 'completionPhotos'];
    } else if (r === 'customer') {
      allowed = ['status'];
    } else {
      forbidden();
    }

    const body = pick(req.body, allowed);

    if (
      body.assignedTechnicianId !== undefined &&
      body.assignedTo === undefined
    ) {
      body.assignedTo = body.assignedTechnicianId;
    }

    delete body.assignedTechnicianId;

    // Technician assignment
    if (body.assignedTo !== undefined) {
      if (body.assignedTo === '' || body.assignedTo === null) {
        booking.assignedTo = undefined;
        delete body.assignedTo;
      } else {
        if (!isId(body.assignedTo)) badRequest('Invalid assignee');

        const staff = await User.findOne({
          _id: body.assignedTo,
          role: { $in: ['technician', 'interior_designer'] },
          isActive: true,
        });

        if (!staff) {
          badRequest('Assignee must be an active technician or designer');
        }
      }
    }

    if (body.projectId === '') {
      booking.projectId = undefined;
      delete body.projectId;
    }

    if (
      body.scheduledDate !== undefined &&
      Number.isNaN(new Date(body.scheduledDate).getTime())
    ) {
      badRequest('Invalid scheduledDate');
    }

    // Status validation
    if (body.status !== undefined) {
      const status = canonical(body.status, BOOKING_STATUSES);

      if (!status) {
        badRequest(
          `status must be one of: ${BOOKING_STATUSES.join(', ')}`
        );
      }

      if (
        r === 'customer' &&
        !(
          status === 'cancelled' &&
          ['pending', 'confirmed'].includes(booking.status)
        )
      ) {
        forbidden('You can only cancel a booking that has not started');
      }

      if (
        (r === 'technician' || r === 'interior_designer') &&
        !['in_progress', 'completed'].includes(status)
      ) {
        forbidden(
          'Assigned staff can only mark a job in progress or completed'
        );
      }

      if (status === 'completed') {
        booking.completedAt = new Date();
      }

      body.status = status;
    }

    // Technician completion photos
    if (body.completionPhotos !== undefined) {
      if (!Array.isArray(body.completionPhotos)) {
        badRequest('completionPhotos must be an array');
      }

      body.completionPhotos = body.completionPhotos
        .filter(photoOk)
        .slice(0, 8);
    }

    if (body.urgency !== undefined) {
      const urgency = canonical(body.urgency, REPAIR_URGENCY);

      if (!urgency) {
        badRequest('Invalid urgency');
      }

      body.urgency = urgency;
    }

    Object.assign(booking, body);

    await booking.save();

    res.json({
      success: true,
      data: await booking.populate(POPULATE),
    });
  })
);

// POST /bookings/:id/review
// Customer can review their own completed booking once.
router.post(
  '/bookings/:id/review',
  ah(async (req, res) => {
    if (roleOf(req) !== 'customer') forbidden();

    if (!isId(req.params.id)) badRequest('Invalid booking id');

    const booking: any = await Booking.findOne({
      _id: req.params.id,
      customerId: uid(req),
    });

    if (!booking) notFound('Booking');

    if (booking.status !== 'completed') {
      badRequest('You can review a booking only after completion');
    }

    if (booking.customerRating) {
      badRequest('You have already reviewed this booking');
    }

    const rating = Number(req.body?.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      badRequest('Rating must be a whole number from 1 to 5');
    }

    booking.customerRating = rating;
    booking.customerFeedback = String(
      req.body?.feedback || ''
    ).trim().slice(0, 2000);

    await booking.save();

    res.json({
      success: true,
      data: booking,
      message: 'Thank you for your feedback',
    });
  })
);

export default router;
