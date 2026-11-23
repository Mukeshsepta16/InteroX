class User {
  final String id;
  final String name;
  final String email;
  final String role;
  final String? phone;

  const User({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.phone,
  });

  factory User.fromJson(Map<String, dynamic> json) => User(
        id: json['_id'] ?? json['id'] ?? '',
        name: json['name'] ?? '',
        email: json['email'] ?? '',
        role: json['role'] ?? 'customer',
        phone: json['phone'],
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        'role': role,
        if (phone != null) 'phone': phone,
      };
}

class Project {
  final String id;
  final String projectCode;
  final String title;
  final String status;
  final double? budget;
  final int? progressPercent;
  final String? description;
  final String? startDate;
  final String? endDate;

  const Project({
    required this.id,
    required this.projectCode,
    required this.title,
    required this.status,
    this.budget,
    this.progressPercent,
    this.description,
    this.startDate,
    this.endDate,
  });

  factory Project.fromJson(Map<String, dynamic> json) => Project(
        id: json['_id'] ?? json['id'] ?? '',
        projectCode: json['projectCode'] ?? '',
        title: json['title'] ?? '',
        status: json['status'] ?? 'pending',
        budget: (json['budget'] as num?)?.toDouble(),
        progressPercent: json['progressPercent'] as int?,
        description: json['description'],
        startDate: json['startDate'],
        endDate: json['endDate'],
      );
}

class Booking {
  final String id;
  final String bookingNumber;
  final String serviceCategory;
  final String status;
  final String? scheduledDate;
  final String? address;
  final String? notes;

  const Booking({
    required this.id,
    required this.bookingNumber,
    required this.serviceCategory,
    required this.status,
    this.scheduledDate,
    this.address,
    this.notes,
  });

  factory Booking.fromJson(Map<String, dynamic> json) => Booking(
        id: json['_id'] ?? json['id'] ?? '',
        bookingNumber: json['bookingNumber'] ?? '',
        serviceCategory: json['serviceCategory'] ?? '',
        status: json['status'] ?? 'pending',
        scheduledDate: json['scheduledDate'],
        address: json['address'],
        notes: json['notes'],
      );
}

class Quotation {
  final String id;
  final String quotationNumber;
  final String title;
  final double totalAmount;
  final String status;
  final List<QuotationItem> items;

  const Quotation({
    required this.id,
    required this.quotationNumber,
    required this.title,
    required this.totalAmount,
    required this.status,
    required this.items,
  });

  factory Quotation.fromJson(Map<String, dynamic> json) => Quotation(
        id: json['_id'] ?? json['id'] ?? '',
        quotationNumber: json['quotationNumber'] ?? '',
        title: json['title'] ?? '',
        totalAmount: (json['totalAmount'] as num?)?.toDouble() ?? 0,
        status: json['status'] ?? 'pending',
        items: (json['items'] as List<dynamic>? ?? [])
            .map((e) => QuotationItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class QuotationItem {
  final String description;
  final double amount;
  final int? quantity;

  const QuotationItem({
    required this.description,
    required this.amount,
    this.quantity,
  });

  factory QuotationItem.fromJson(Map<String, dynamic> json) => QuotationItem(
        description: json['description'] ?? '',
        amount: (json['amount'] as num?)?.toDouble() ?? 0,
        quantity: json['quantity'] as int?,
      );
}

class Design {
  final String id;
  final String roomType;
  final String designStyle;
  final String status;
  final List<dynamic> concepts;
  final String? imageUrl;

  const Design({
    required this.id,
    required this.roomType,
    required this.designStyle,
    required this.status,
    required this.concepts,
    this.imageUrl,
  });

  factory Design.fromJson(Map<String, dynamic> json) => Design(
        id: json['_id'] ?? json['id'] ?? '',
        roomType: json['roomType'] ?? '',
        designStyle: json['designStyle'] ?? '',
        status: json['status'] ?? 'pending',
        concepts: json['concepts'] as List<dynamic>? ?? [],
        imageUrl: json['imageUrl'],
      );
}

class SupportTicket {
  final String id;
  final String ticketNumber;
  final String subject;
  final String description;
  final String status;
  final String category;
  final String? createdAt;

  const SupportTicket({
    required this.id,
    required this.ticketNumber,
    required this.subject,
    required this.description,
    required this.status,
    required this.category,
    this.createdAt,
  });

  factory SupportTicket.fromJson(Map<String, dynamic> json) => SupportTicket(
        id: json['_id'] ?? json['id'] ?? '',
        ticketNumber: json['ticketNumber'] ?? '',
        subject: json['subject'] ?? '',
        description: json['description'] ?? '',
        status: json['status'] ?? 'open',
        category: json['category'] ?? 'general',
        createdAt: json['createdAt'],
      );
}
