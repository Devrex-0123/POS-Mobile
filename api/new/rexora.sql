-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Oct 31, 2025 at 04:58 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `rexora`
--

-- --------------------------------------------------------

--
-- Table structure for table `add_categories`
--

CREATE TABLE `add_categories` (
  `brand_id` int(11) NOT NULL,
  `brand_name` varchar(100) NOT NULL,
  `brand_image` varchar(100) NOT NULL,
  `description` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `add_categories`
--

INSERT INTO `add_categories` (`brand_id`, `brand_name`, `brand_image`, `description`) VALUES
(19, 'G-SHOCK', '1761233262_g-shock.png', 'mamahalin'),
(20, 'ROLEX', '1761233274_rolex.png', 'mamahalin'),
(21, 'TISSOT', '1761233285_tissot.png', 'mamahalin'),
(22, 'CASIO', '1761236478_casio.png', 'motor');

-- --------------------------------------------------------

--
-- Table structure for table `add_product`
--

CREATE TABLE `add_product` (
  `product_id` int(11) NOT NULL,
  `product_name` varchar(100) NOT NULL,
  `photo_url` varchar(100) NOT NULL,
  `description` text NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `status` enum('Available','Not Available','','') NOT NULL DEFAULT 'Not Available',
  `brand_id` int(11) NOT NULL,
  `quantity` int(11) DEFAULT 0,
  `supplier_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `add_product`
--

INSERT INTO `add_product` (`product_id`, `product_name`, `photo_url`, `description`, `price`, `status`, `brand_id`, `quantity`, `supplier_id`) VALUES
(20, 'Datejust 41', '1761234385_datejust 41.jpg', 'chill, professional', 999.99, 'Available', 22, 10, 17),
(21, 'CELLINI', '1761234948_cellini.jpg', 'chill, dark', 12000.00, 'Available', 20, 4, 18),
(22, 'MILGAUSS', '1761234992_milgauss.jpg', 'chill, loner', 12000.00, 'Available', 20, 2, 18),
(24, 'Mr-G', '1761538297_photo6.jpg', 'chill, professional', 50000.00, 'Available', 19, 5, 14),
(25, 'masterpiece', '1761881928_masterpiece.jpg', 'chill, professional', 1000.00, 'Available', 21, 99, 14);

-- --------------------------------------------------------

--
-- Table structure for table `inventory`
--

CREATE TABLE `inventory` (
  `inventory_id` int(11) NOT NULL,
  `stock` int(11) NOT NULL,
  `stock_in` datetime DEFAULT current_timestamp(),
  `stock_out` datetime DEFAULT NULL,
  `product_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `inventory`
--

INSERT INTO `inventory` (`inventory_id`, `stock`, `stock_in`, `stock_out`, `product_id`) VALUES
(10, 2, '2025-10-26 11:09:32', NULL, 20),
(11, 2, '2025-10-26 13:45:55', NULL, 21),
(12, 5, '2025-10-29 01:14:18', NULL, 24),
(13, 123023, '2025-10-31 11:39:10', NULL, 25);

-- --------------------------------------------------------

--
-- Table structure for table `sales`
--

CREATE TABLE `sales` (
  `sale_id` int(11) NOT NULL,
  `sale_date` datetime DEFAULT current_timestamp(),
  `total_amount` decimal(10,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `sales`
--

INSERT INTO `sales` (`sale_id`, `sale_date`, `total_amount`) VALUES
(2, '2025-10-28 13:17:36', 24000.00),
(3, '2025-10-28 13:31:33', 24000.00),
(4, '2025-10-28 13:31:35', 24000.00),
(5, '2025-10-28 13:35:25', 12999.99),
(6, '2025-10-28 13:59:00', 999.99),
(7, '2025-10-21 00:00:00', 999.99),
(8, '2025-10-28 13:59:58', 12999.99),
(9, '2025-10-28 00:00:00', 12999.99),
(10, '2025-10-28 17:44:59', 12999.99),
(11, '2025-10-28 18:00:36', 13999.98),
(13, '2025-10-31 11:45:21', 1000.00);

-- --------------------------------------------------------

--
-- Table structure for table `sale_items`
--

CREATE TABLE `sale_items` (
  `sale_item_id` int(11) NOT NULL,
  `sale_id` int(11) NOT NULL,
  `product_id` int(11) NOT NULL,
  `quantity` int(11) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `subtotal` decimal(10,2) NOT NULL,
  `payment_method` enum('Cash','G-Cash','','') NOT NULL DEFAULT 'Cash'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `sale_items`
--

INSERT INTO `sale_items` (`sale_item_id`, `sale_id`, `product_id`, `quantity`, `price`, `subtotal`, `payment_method`) VALUES
(2, 2, 22, 1, 12000.00, 12000.00, 'Cash'),
(3, 2, 21, 1, 12000.00, 12000.00, 'Cash'),
(4, 3, 22, 1, 12000.00, 12000.00, 'Cash'),
(5, 3, 21, 1, 12000.00, 12000.00, 'Cash'),
(6, 4, 22, 1, 12000.00, 12000.00, 'Cash'),
(7, 4, 21, 1, 12000.00, 12000.00, 'Cash'),
(8, 5, 22, 1, 12000.00, 12000.00, 'Cash'),
(9, 5, 20, 1, 999.99, 999.99, 'Cash'),
(10, 6, 20, 1, 999.99, 999.99, 'Cash'),
(11, 7, 20, 1, 999.99, 999.99, 'Cash'),
(12, 8, 22, 1, 12000.00, 12000.00, 'Cash'),
(13, 8, 20, 1, 999.99, 999.99, 'Cash'),
(14, 9, 22, 1, 12000.00, 12000.00, 'Cash'),
(15, 9, 20, 1, 999.99, 999.99, 'Cash'),
(16, 10, 20, 1, 999.99, 999.99, 'Cash'),
(17, 10, 22, 1, 12000.00, 12000.00, 'Cash'),
(18, 11, 22, 1, 12000.00, 12000.00, 'Cash'),
(19, 11, 20, 2, 999.99, 1999.98, 'Cash'),
(21, 13, 25, 1, 1000.00, 1000.00, 'Cash');

-- --------------------------------------------------------

--
-- Table structure for table `supplier`
--

CREATE TABLE `supplier` (
  `supplier_id` int(11) NOT NULL,
  `supplier_name` varchar(100) NOT NULL,
  `contact` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `supplier`
--

INSERT INTO `supplier` (`supplier_id`, `supplier_name`, `contact`) VALUES
(14, 'KimWatches Shop', 'sample@gmail.com'),
(17, 'SonJingWoo Shop', 'sample@gmail.com'),
(18, 'Arexa Watches', 'arexa@gmail.com');

-- --------------------------------------------------------

--
-- Table structure for table `user`
--

CREATE TABLE `user` (
  `user_id` int(11) NOT NULL,
  `username` varchar(100) NOT NULL,
  `password` varchar(100) NOT NULL,
  `role` enum('Admin','Cashier','','') NOT NULL DEFAULT 'Admin'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `user`
--

INSERT INTO `user` (`user_id`, `username`, `password`, `role`) VALUES
(1, 'admin', '$2y$10$U77C0CM1dleuHgaWopKEteWLeivDPxkPHmwzpP1r7i1Kxh8XGAs/m', 'Admin'),
(5, 'gica@gmail.com', '$2y$10$IQlwDz5RdG0XEFH./.u64u4GqCOv5caclyI1/bflqQX2LvPtWn0Sy', 'Admin'),
(6, 'cashier', '$2y$10$3DgOXjpfAOsZTgmdROKgE.FJWO4SzXe750kCKTHqpWxaWTivhYrJy', 'Cashier'),
(7, 'sample1', '$2y$10$IaTqOueQDAU987s687fnjeJ5259PXtBRODGE2MHbYAgOim.fJm9qi', 'Cashier');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `add_categories`
--
ALTER TABLE `add_categories`
  ADD PRIMARY KEY (`brand_id`),
  ADD UNIQUE KEY `brand_name` (`brand_name`);

--
-- Indexes for table `add_product`
--
ALTER TABLE `add_product`
  ADD PRIMARY KEY (`product_id`),
  ADD UNIQUE KEY `product_name` (`product_name`),
  ADD KEY `brand_id_fk` (`brand_id`),
  ADD KEY `supplier_id` (`supplier_id`);

--
-- Indexes for table `inventory`
--
ALTER TABLE `inventory`
  ADD PRIMARY KEY (`inventory_id`),
  ADD KEY `product_id` (`product_id`);

--
-- Indexes for table `sales`
--
ALTER TABLE `sales`
  ADD PRIMARY KEY (`sale_id`);

--
-- Indexes for table `sale_items`
--
ALTER TABLE `sale_items`
  ADD PRIMARY KEY (`sale_item_id`),
  ADD KEY `sale_id` (`sale_id`),
  ADD KEY `product_id` (`product_id`);

--
-- Indexes for table `supplier`
--
ALTER TABLE `supplier`
  ADD PRIMARY KEY (`supplier_id`);

--
-- Indexes for table `user`
--
ALTER TABLE `user`
  ADD PRIMARY KEY (`user_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `add_categories`
--
ALTER TABLE `add_categories`
  MODIFY `brand_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23;

--
-- AUTO_INCREMENT for table `add_product`
--
ALTER TABLE `add_product`
  MODIFY `product_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=26;

--
-- AUTO_INCREMENT for table `inventory`
--
ALTER TABLE `inventory`
  MODIFY `inventory_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `sales`
--
ALTER TABLE `sales`
  MODIFY `sale_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `sale_items`
--
ALTER TABLE `sale_items`
  MODIFY `sale_item_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=22;

--
-- AUTO_INCREMENT for table `supplier`
--
ALTER TABLE `supplier`
  MODIFY `supplier_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=19;

--
-- AUTO_INCREMENT for table `user`
--
ALTER TABLE `user`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `add_product`
--
ALTER TABLE `add_product`
  ADD CONSTRAINT `add_product_ibfk_1` FOREIGN KEY (`brand_id`) REFERENCES `add_categories` (`brand_id`),
  ADD CONSTRAINT `add_product_ibfk_2` FOREIGN KEY (`supplier_id`) REFERENCES `supplier` (`supplier_id`);

--
-- Constraints for table `inventory`
--
ALTER TABLE `inventory`
  ADD CONSTRAINT `inventory_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `add_product` (`product_id`);

--
-- Constraints for table `sale_items`
--
ALTER TABLE `sale_items`
  ADD CONSTRAINT `sale_items_ibfk_1` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`sale_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `sale_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `add_product` (`product_id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
