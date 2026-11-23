import 'package:flutter/material.dart';
import '../core/theme.dart';

class StatusChip extends StatelessWidget {
  final String status;
  final double fontSize;

  const StatusChip({super.key, required this.status, this.fontSize = 11});

  static Color _bg(String s) {
    switch (s.toLowerCase()) {
      case 'active':
      case 'completed':
      case 'approved':
      case 'confirmed':
      case 'resolved':
        return const Color(0xFFE8F5E9);
      case 'pending':
      case 'in_review':
      case 'review':
        return const Color(0xFFFFF8E1);
      case 'in_progress':
      case 'ongoing':
        return const Color(0xFFE3F2FD);
      case 'cancelled':
      case 'rejected':
      case 'failed':
        return const Color(0xFFFFEBEE);
      case 'open':
        return const Color(0xFFE8EAF6);
      default:
        return const Color(0xFFF5F5F5);
    }
  }

  static Color _fg(String s) {
    switch (s.toLowerCase()) {
      case 'active':
      case 'completed':
      case 'approved':
      case 'confirmed':
      case 'resolved':
        return const Color(0xFF2E7D32);
      case 'pending':
      case 'in_review':
      case 'review':
        return const Color(0xFFF57F17);
      case 'in_progress':
      case 'ongoing':
        return const Color(0xFF1565C0);
      case 'cancelled':
      case 'rejected':
      case 'failed':
        return const Color(0xFFC62828);
      case 'open':
        return const Color(0xFF283593);
      default:
        return InterioXColors.neutralGrey;
    }
  }

  @override
  Widget build(BuildContext context) {
    final label = status.replaceAll('_', ' ').toUpperCase();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: _bg(status),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: _fg(status),
          fontSize: fontSize,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
        ),
      ),
    );
  }
}
