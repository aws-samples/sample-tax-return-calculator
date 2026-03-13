import { describe, it, expect } from 'vitest';
import { computeCarLoanInterestDeduction, routeCarLoanInterest } from '../../src/car-loan';
import type { CarLoanInterestData } from '../../src/types';

describe('computeCarLoanInterestDeduction', () => {
  it('returns empty results for no vehicles', () => {
    const result = computeCarLoanInterestDeduction([]);
    expect(result.perVehicle).toEqual([]);
    expect(result.totalDeductible).toBe(0);
  });

  it('computes 100% business use deduction', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Work Truck',
        annualLoanInterestPaid: 2400,
        totalMilesDriven: 20000,
        businessMilesDriven: 20000,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    expect(result.perVehicle[0].businessUsePercentage).toBe(1);
    expect(result.perVehicle[0].deductibleInterest).toBe(2400);
    expect(result.totalDeductible).toBe(2400);
  });

  it('computes partial business use deduction', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Sedan',
        annualLoanInterestPaid: 1200,
        totalMilesDriven: 10000,
        businessMilesDriven: 6000,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    expect(result.perVehicle[0].businessUsePercentage).toBeCloseTo(0.6, 10);
    expect(result.perVehicle[0].deductibleInterest).toBeCloseTo(720, 10);
    expect(result.totalDeductible).toBeCloseTo(720, 10);
  });

  it('returns zero deduction when business miles are zero', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Personal Car',
        annualLoanInterestPaid: 3000,
        totalMilesDriven: 15000,
        businessMilesDriven: 0,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    expect(result.perVehicle[0].businessUsePercentage).toBe(0);
    expect(result.perVehicle[0].deductibleInterest).toBe(0);
    expect(result.totalDeductible).toBe(0);
  });

  it('handles zero total miles driven (division by zero guard)', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Garaged Car',
        annualLoanInterestPaid: 1000,
        totalMilesDriven: 0,
        businessMilesDriven: 0,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    expect(result.perVehicle[0].businessUsePercentage).toBe(0);
    expect(result.perVehicle[0].deductibleInterest).toBe(0);
  });

  it('aggregates multiple vehicles', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Truck',
        annualLoanInterestPaid: 2000,
        totalMilesDriven: 20000,
        businessMilesDriven: 10000,
      },
      {
        vehicleDescription: 'SUV',
        annualLoanInterestPaid: 1500,
        totalMilesDriven: 15000,
        businessMilesDriven: 5000,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    // Truck: 2000 * 0.5 = 1000, SUV: 1500 * (1/3) = 500
    expect(result.perVehicle[0].deductibleInterest).toBe(1000);
    expect(result.perVehicle[1].deductibleInterest).toBeCloseTo(500, 10);
    expect(result.totalDeductible).toBeCloseTo(1500, 10);
  });

  it('defaults routedTo to itemized', () => {
    const vehicles: CarLoanInterestData[] = [
      {
        vehicleDescription: 'Car',
        annualLoanInterestPaid: 1000,
        totalMilesDriven: 10000,
        businessMilesDriven: 5000,
      },
    ];
    const result = computeCarLoanInterestDeduction(vehicles);
    expect(result.perVehicle[0].routedTo).toBe('itemized');
  });
});

describe('routeCarLoanInterest', () => {
  it('routes to Schedule C when taxpayer has small business', () => {
    const result = routeCarLoanInterest(1500, true);
    expect(result.scheduleC).toBe(1500);
    expect(result.itemized).toBe(0);
  });

  it('routes to itemized when taxpayer has no small business', () => {
    const result = routeCarLoanInterest(1500, false);
    expect(result.scheduleC).toBe(0);
    expect(result.itemized).toBe(1500);
  });

  it('handles zero deductible interest', () => {
    const result = routeCarLoanInterest(0, true);
    expect(result.scheduleC).toBe(0);
    expect(result.itemized).toBe(0);
  });
});
