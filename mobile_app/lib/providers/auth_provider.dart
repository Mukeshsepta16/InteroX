import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/api_client.dart';
import '../models/user_model.dart';

class AuthState {
  final User? user;
  final bool isLoading;
  final String? error;

  const AuthState({this.user, this.isLoading = false, this.error});

  AuthState copyWith({User? user, bool? isLoading, String? error}) => AuthState(
        user: user ?? this.user,
        isLoading: isLoading ?? this.isLoading,
        error: error,
      );

  bool get isAuthenticated => user != null;
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(const AuthState());

  Future<void> checkAuth() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('access_token');
    final userJson = prefs.getString('user_data');
    if (token != null && token.isNotEmpty && userJson != null) {
      try {
        final userData = jsonDecode(userJson) as Map<String, dynamic>;
        state = state.copyWith(user: User.fromJson(userData));
      } catch (_) {
        // corrupt stored data — clear it
        await prefs.remove('access_token');
        await prefs.remove('user_data');
      }
    }
  }

  Future<void> login(String email, String password) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final res = await apiClient.dio.post('/auth/login', data: {
        'email': email.trim(),
        'password': password,
      });
      final data = res.data['data'] ?? res.data;
      final token = data['accessToken'] ?? data['token'] ?? '';
      final userData = data['user'] as Map<String, dynamic>? ?? {};
      final user = User.fromJson(userData);
      if (user.role != 'customer') {
        throw Exception('STAFF_ACCOUNT');
      }

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('access_token', token);
      await prefs.setString('user_data', jsonEncode(user.toJson()));

      state = state.copyWith(isLoading: false, user: user);
    } catch (e) {
      String msg = 'Login failed. Please check your credentials.';
      if (e.toString().contains('STAFF_ACCOUNT')) {
        msg = 'This app is for customers. Staff should sign in to the InterioX web portal.';
      } else if (e.toString().contains('429')) {
        msg = 'Too many attempts. Please wait a few minutes and try again.';
      } else if (e.toString().contains('401') || e.toString().contains('Invalid')) {
        msg = 'Invalid email or password.';
      } else if (e.toString().contains('SocketException') || e.toString().contains('connection')) {
        msg = 'Network error. Please check your connection.';
      }
      state = state.copyWith(isLoading: false, error: msg);
      rethrow;
    }
  }

  Future<void> register(String name, String email, String password, String phone) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final res = await apiClient.dio.post('/auth/register', data: {
        'name': name.trim(),
        'email': email.trim(),
        'password': password,
        if (phone.trim().isNotEmpty) 'phone': phone.trim(),
      });
      final data = res.data['data'] ?? res.data;
      final token = data['accessToken'] ?? data['token'] ?? '';
      final user = User.fromJson(data['user'] as Map<String, dynamic>? ?? {});

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('access_token', token);
      await prefs.setString('user_data', jsonEncode(user.toJson()));

      state = state.copyWith(isLoading: false, user: user);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: apiError(e, 'Could not create your account. Please try again.'));
      rethrow;
    }
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('access_token');
    await prefs.remove('user_data');
    state = const AuthState();
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>(
  (ref) => AuthNotifier(),
);
